import Fastify from 'fastify'
import fastifyHelmet from '@fastify/helmet'
import crypto from 'crypto'

import { getEnv } from './config/env.js'
import { createPool, runMigrations, getActiveLicense as dbGetActiveLicense, touchSession as dbTouchSession, listActiveConfigs as dbListActiveConfigs, getActiveConfigById as dbGetActiveConfigById } from './db/pool.js'
import authRoutes from './routes/auth.js'
import gatewayRoutes from './routes/gateway.js'

const env = getEnv()
const startedAt = new Date().toISOString()

const fastify = Fastify({
  logger: {
    redact: {
      paths: ['req.headers["x-openai-key"]', 'req.headers["x-license-key"]', 'req.headers["x-license-session"]'],
      censor: '[REDACTED]'
    }
  },
  bodyLimit: env.BODY_LIMIT,
  trustProxy: env.TRUST_PROXY
})

const pool = createPool(env.DATABASE_URL, { ssl: { rejectUnauthorized: false }, max: 10, idleTimeoutMillis: 60000, connectionTimeoutMillis: 5000, statementTimeoutMs: 120000 })
const clientVersion = 'gateway-' + (process.env.npm_package_version || '0.0.0')

// Helpers on instance for routes
fastify.decorate('db', {
  getActiveLicense: (keyHash) => dbGetActiveLicense(pool, keyHash),
  touchSession: (licenseId, sessionId) => dbTouchSession(pool, licenseId, sessionId),
  listActiveConfigs: (licenseId) => dbListActiveConfigs(pool, licenseId),
  getActiveConfigById: (licenseId, configId) => dbGetActiveConfigById(pool, licenseId, configId)
})
fastify.decorate('hmacLicense', (key) => crypto.createHmac('sha256', env.PEPPER || '').update(key).digest('hex'))

// Periodic cleanup: remove ended sessions older than 7 days
const SESSIONS_TTL_DAYS = Number(process.env.SESSIONS_TTL_DAYS || 7)
let cleanupTimer = null
function scheduleCleanup() {
  if (!pool) return
  const intervalMs = 6 * 60 * 60 * 1000 // every 6 hours
  const run = async () => {
    try {
      await pool.query("delete from license_sessions where ended_at is not null and ended_at < now() - ($1 || ' days')::interval", [String(SESSIONS_TTL_DAYS)])
    } catch (e) {
      try { fastify.log.warn({ err: String(e?.message || e) }, 'session cleanup failed') } catch {}
    }
  }
  cleanupTimer = setInterval(run, intervalMs)
  run().catch(() => {})
}

await runMigrations(pool)
scheduleCleanup()

await fastify.register(fastifyHelmet)
await fastify.register(async function healthz(f) {
  f.get('/healthz', async () => {
    let db = false
    try { if (pool) { const r = await pool.query('SELECT 1 AS x'); db = r?.rows?.[0]?.x === 1 } } catch { db = false }
    return { ok: true, db, version: clientVersion, startedAt }
  })
})
await fastify.register(authRoutes, { pool, hmacLicense: fastify.hmacLicense, clientVersion })
await fastify.register(gatewayRoutes, { pool, hmacLicense: fastify.hmacLicense })

const closeAll = async () => {
  try { if (cleanupTimer) clearInterval(cleanupTimer) } catch {}
  try { await fastify.close() } catch {}
  try { if (pool) await pool.end() } catch {}
}

process.on('SIGTERM', closeAll)
process.on('SIGINT', closeAll)

fastify.listen({ port: env.PORT, host: '0.0.0.0' }).then(() => {
  fastify.log.info(`gateway listening on ${env.PORT}`)
})


