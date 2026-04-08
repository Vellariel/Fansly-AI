import pkg from 'pg'
const { Pool } = pkg

export function createPool(connectionString, options = {}) {
  if (!connectionString) return null
  const {
    ssl = { rejectUnauthorized: false },
    max = 10,
    idleTimeoutMillis = 60000,
    connectionTimeoutMillis = 5000,
    statementTimeoutMs = 120000
  } = options
  const pool = new Pool({ connectionString, ssl, max, idleTimeoutMillis, connectionTimeoutMillis })
  if (statementTimeoutMs && Number(statementTimeoutMs) > 0) {
    pool.on('connect', (client) => {
      client.query(`SET statement_timeout = ${Number(statementTimeoutMs)}`).catch(() => {})
    })
  }
  return pool
}

export async function runMigrations(pool) {
  if (!pool) return
  // Ensure pgcrypto is available for gen_random_uuid(); ignore if not allowed
  try { await pool.query('create extension if not exists pgcrypto;') } catch {}
  await pool.query(`
    create table if not exists licenses (
      id serial primary key,
      key_hash text unique not null,
      status text not null default 'active',
      issued_to text,
      issued_at timestamptz default now()
    );

    create table if not exists license_sessions (
      id serial primary key,
      license_id integer not null references licenses(id) on delete cascade,
      session_id text not null unique,
      created_at timestamptz not null,
      last_seen_at timestamptz not null,
      ended_at timestamptz,
      client_version text,
      ip text,
      user_agent text
    );

    create index if not exists idx_licenses_key_hash on licenses(key_hash);
    create index if not exists idx_sessions_license_active on license_sessions(license_id) where ended_at is null;
    create index if not exists idx_sessions_session_id on license_sessions(session_id);
    create index if not exists idx_sessions_ended_at on license_sessions(ended_at) where ended_at is not null;

    create table if not exists configs (
      id uuid primary key default gen_random_uuid(),
      license_id integer not null references licenses(id) on delete cascade,
      issued_to text,
      name text not null,
      openai_api_key text not null,
      system_prompt text not null default '',
      model text not null default 'gpt-5',
      temperature numeric not null default 1.0,
      top_p numeric not null default 1.0,
      max_output_tokens integer,
      reasoning_effort text,
      created_at timestamptz not null default now()
    );

    create index if not exists idx_configs_license_name on configs(license_id, name);

    -- Add updated_at column if missing
    do $$ begin
      alter table configs add column if not exists updated_at timestamptz not null default now();
    exception when others then null; end $$;

    create or replace function configs_set_issued_to() returns trigger as $$
    begin
      select issued_to into new.issued_to from licenses where id = new.license_id;
      return new;
    end;
    $$ language plpgsql;
    drop trigger if exists trg_configs_set_issued_to on configs;
    create trigger trg_configs_set_issued_to
      before insert or update of license_id on configs
      for each row execute function configs_set_issued_to();

    create or replace function licenses_propagate_issued_to() returns trigger as $$
    begin
      update configs set issued_to = new.issued_to where license_id = new.id;
      return new;
    end;
    $$ language plpgsql;
    drop trigger if exists trg_licenses_propagate_issued_to on licenses;
    create trigger trg_licenses_propagate_issued_to
      after update of issued_to on licenses
      for each row execute function licenses_propagate_issued_to();

    -- Touch updated_at on updates
    create or replace function configs_touch_updated_at() returns trigger as $$
    begin
      new.updated_at = now();
      return new;
    end;
    $$ language plpgsql;
    drop trigger if exists trg_configs_touch_updated_at on configs;
    create trigger trg_configs_touch_updated_at
      before update on configs
      for each row execute function configs_touch_updated_at();

    -- Notify listeners about changes
    create or replace function configs_notify_changed() returns trigger as $$
    declare
      lic_id integer;
      cfg_id uuid;
    begin
      if (TG_OP = 'DELETE') then
        lic_id := old.license_id;
        cfg_id := old.id;
      else
        lic_id := new.license_id;
        cfg_id := new.id;
      end if;
      perform pg_notify('configs_changed', json_build_object('license_id', lic_id, 'config_id', cfg_id, 'op', TG_OP)::text);
      return null;
    end;
    $$ language plpgsql;
    drop trigger if exists trg_configs_notify_changed on configs;
    create trigger trg_configs_notify_changed
      after insert or update or delete on configs
      for each row execute function configs_notify_changed();
  `)
}

export async function getActiveLicense(pool, keyHash) {
  if (!pool) return { ok: true, license: null }
  const { rows } = await pool.query('select id,status from licenses where key_hash=$1 limit 1', [keyHash])
  const row = rows[0]
  if (!row) return { ok: false, status: 403, error: { code: 'LICENSE_REVOKED', message: 'License is revoked.' } }
  if (row.status !== 'active') return { ok: false, status: 403, error: { code: 'LICENSE_REVOKED', message: 'License is revoked.' } }
  return { ok: true, license: row }
}

export async function endActiveSessions(pool, licenseId) {
  if (!pool) return
  await pool.query('update license_sessions set ended_at=now() where license_id=$1 and ended_at is null', [licenseId])
}

export async function createSession(pool, licenseId, sessionId, req, clientVersion) {
  if (!pool) return
  await pool.query(
    'insert into license_sessions (license_id, session_id, created_at, last_seen_at, client_version, ip, user_agent) values ($1,$2,now(),now(),$3,$4,$5)'
    , [licenseId, sessionId, clientVersion, req.ip, req.headers['user-agent'] || '']
  )
}

export async function touchSession(pool, licenseId, sessionId) {
  if (!pool) return { ok: true }
  const { rows } = await pool.query('select id,ended_at from license_sessions where license_id=$1 and session_id=$2 limit 1', [licenseId, sessionId])
  const row = rows[0]
  if (!row || row.ended_at) return { ok: false, status: 401, error: { code: 'SESSION_EXPIRED', message: 'License session is not active.' } }
  await pool.query('update license_sessions set last_seen_at=now() where id=$1', [row.id])
  return { ok: true }
}


export async function listActiveConfigs(pool, licenseId) {
  if (!pool) return []
  const { rows } = await pool.query(
    'select id, name, model from configs where license_id=$1 order by created_at asc',
    [licenseId]
  )
  return rows
}

export async function getActiveConfigById(pool, licenseId, configId) {
  if (!pool) return null
  const { rows } = await pool.query(
    'select id, name, system_prompt, model, temperature, top_p, max_output_tokens, reasoning_effort, openai_api_key from configs where license_id=$1 and id=$2 limit 1',
    [licenseId, configId]
  )
  return rows[0] || null
}


