import { callOpenAI, extractResponseText } from '../services/openai.js'
import { sendError } from '../lib/errors.js'
import { logRequestStart, logAttempt, logFinish } from '../lib/logger.js'

export default async function gatewayRoutes(fastify, opts) {
  const { pool, hmacLicense } = opts

  const CHECK_TIMEOUT_MS = Number(process.env.CHECK_TIMEOUT_MS || 15000)
  const CHECK_MAX_ATTEMPTS = Number(process.env.CHECK_MAX_ATTEMPTS || 2)

  function header(req, name) { return req.headers[name.toLowerCase()] }

  // Basic schemas for documentation/validation
  const headersSchema = {
    type: 'object',
    required: ['x-license-key', 'x-license-session', 'content-type'],
    properties: {
      'x-license-key': { type: 'string' },
      'x-license-session': { type: 'string' },
      'x-openai-key': { type: 'string' },
      'content-type': { type: 'string' }
    }
  }
  const authHeadersSchema = {
    type: 'object',
    required: ['x-license-key', 'x-license-session'],
    properties: {
      'x-license-key': { type: 'string' },
      'x-license-session': { type: 'string' }
    }
  }

  async function validateLicenseAndSession(req) {
    const licenseKey = header(req, 'x-license-key')
    const sessionId = header(req, 'x-license-session')
    if (!licenseKey || !sessionId) {
      return { ok: false, error: { code: 'LICENSE_MISSING', message: 'Missing license headers.' }, status: 401 }
    }
    if (!pool) return { ok: true }
    const lic = await fastify.db.getActiveLicense(hmacLicense(licenseKey))
    if (!lic.ok) return lic
    const ses = await fastify.db.touchSession(lic.license.id, sessionId)
    if (!ses.ok) return ses
    return { ok: true, license: lic.license }
  }

  fastify.post('/openai/check', { schema: { headers: headersSchema } }, async (req, reply) => {
    const started = Date.now()
    logRequestStart(fastify.log, req, 'openai.check')
    const v = await validateLicenseAndSession(req)
    if (!v.ok) return sendError(reply, v.error.code, v.error.message, v.status)
    const openaiKey = header(req, 'x-openai-key')
    if (!openaiKey) return sendError(reply, 'OPENAI_UNAUTHORIZED', 'Missing key', 401)
    const payload = { model: 'gpt-5', input: [{ role: 'user', content: [{ type: 'input_text', text: 'ping' }] }], user: 'probe' }
    const res = await callOpenAI({ openaiKey, payload, timeoutMs: CHECK_TIMEOUT_MS, maxAttempts: CHECK_MAX_ATTEMPTS, logger: fastify.log })
    if (res.ok) return reply.send({ ok: true, provider: 'openai', model: 'gpt-5', openai_ms: Date.now() - started })
    const code = res.status
    logAttempt(fastify.log, { route: 'openai.check', attempt: 1, code, ms: Date.now() - started })
    if (code === 401) return sendError(reply, 'OPENAI_UNAUTHORIZED', 'Invalid key', 401)
    if (code === 429) return sendError(reply, 'OPENAI_RATE_LIMITED', 'Rate limited', 429)
    return sendError(reply, 'UPSTREAM', 'Provider error', 502)
  })

  // Simple in-memory cache for configs: key is `${license_id}:${config_id}`; TTL 10m
  const configCache = new Map()
  const CONFIG_TTL_MS = 10 * 60 * 1000
  function getCachedConfig(licenseId, configId) {
    const key = `${licenseId}:${configId}`
    const v = configCache.get(key)
    if (!v) return null
    if (Date.now() - v.t > CONFIG_TTL_MS) { configCache.delete(key); return null }
    return v.c
  }
  function setCachedConfig(licenseId, configId, config) {
    const key = `${licenseId}:${configId}`
    configCache.set(key, { t: Date.now(), c: config })
  }

  // In-memory cache for configs list per license_id; TTL 10m
  const configsListCache = new Map()
  const CONFIGS_LIST_TTL_MS = 10 * 60 * 1000
  function getCachedConfigsList(licenseId) {
    const v = configsListCache.get(licenseId)
    if (!v) return null
    if (Date.now() - v.t > CONFIGS_LIST_TTL_MS) { configsListCache.delete(licenseId); return null }
    return v.c
  }
  function setCachedConfigsList(licenseId, list) {
    configsListCache.set(licenseId, { t: Date.now(), c: list })
  }

  // Invalidate caches on DB changes via LISTEN/NOTIFY
  if (pool) {
    try {
      const client = await pool.connect()
      await client.query('LISTEN configs_changed')
      client.on('notification', (msg) => {
        try {
          const payload = JSON.parse(msg?.payload || '{}')
          const licId = payload?.license_id
          const cfgId = payload?.config_id
          if (licId) {
            // Invalidate list cache for this license
            configsListCache.delete(licId)
            // Invalidate any per-config entries for this license
            for (const key of Array.from(configCache.keys())) {
              if (typeof key === 'string' && key.startsWith(String(licId) + ':')) {
                configCache.delete(key)
              }
            }
          }
          if (!licId && cfgId) {
            // Fallback: remove any keys ending with this config id
            for (const key of Array.from(configCache.keys())) {
              if (typeof key === 'string' && key.endsWith(':' + String(cfgId))) {
                configCache.delete(key)
              }
            }
          }
        } catch {}
      })
      client.on('error', () => {})
    } catch {}
  }

  fastify.get('/configs', { schema: { headers: authHeadersSchema } }, async (req, reply) => {
    const v = await validateLicenseAndSession(req)
    if (!v.ok) return sendError(reply, v.error.code, v.error.message, v.status)
    if (!pool) return reply.send([])
    let out = getCachedConfigsList(v.license.id)
    if (!out) {
      const rows = await fastify.db.listActiveConfigs(v.license.id)
      out = rows.map(r => ({ id: r.id, name: r.name, model: r.model }))
      setCachedConfigsList(v.license.id, out)
    }
    return reply.send(out)
  })

  fastify.post('/gateway/respond', {
    schema: {
      headers: headersSchema,
      body: {
        type: 'object',
        required: ['chat_id', 'profile_id', 'messages', 'config_id'],
        properties: {
          chat_id: { type: 'string' },
          profile_id: { type: 'string' },
          config_id: { type: 'string' },
          messages: {
            type: 'array', items: {
              type: 'object',
              required: ['author', 'text', 'attachments'],
              properties: {
                author: { type: 'string', enum: ['user', 'assistant'] },
                text: { type: 'string' },
                attachments: {
                  type: 'array', items: {
                    type: 'object', required: ['type'], properties: { type: { type: 'string', enum: ['photo', 'video', 'gif', 'audio'] } }
                  }
                },
                replyTo: {
                  type: 'object',
                  required: ['author', 'text', 'attachments'],
                  properties: {
                    author: { type: 'string', enum: ['user', 'assistant'] },
                    text: { type: 'string' },
                    attachments: {
                      type: 'array', items: {
                        type: 'object', required: ['type'], properties: { type: { type: 'string', enum: ['photo', 'video', 'gif', 'audio'] } }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }, async (req, reply) => {
    const started = Date.now()
    logRequestStart(fastify.log, req, 'gateway.respond')
    const v = await validateLicenseAndSession(req)
    if (!v.ok) return sendError(reply, v.error.code, v.error.message, v.status)
    const openaiKeyHeader = header(req, 'x-openai-key')

    const body = req.body || {}
    const { chat_id, profile_id, messages, config_id } = body
    if (!chat_id || !profile_id || !Array.isArray(messages) || !config_id) return sendError(reply, 'BAD_REQUEST', 'Invalid body', 400)

    // Resolve config: prefer config_id from DB; fallback to global ai config + header key for backward compatibility
    let resolved = null
    if (config_id && pool) {
      resolved = getCachedConfig(v.license.id, config_id)
      if (!resolved) {
        resolved = await fastify.db.getActiveConfigById(v.license.id, config_id)
        if (!resolved) return sendError(reply, 'BAD_REQUEST', 'Invalid config_id', 400)
        setCachedConfig(v.license.id, config_id, resolved)
      }
    }

    // Normalize system prompt: preserve intended line breaks and tabs
    const normalizePrompt = (s) => {
      if (!s) return ''
      // unify CRLF/CR to LF
      let out = String(s).replace(/\r\n?|\u000d\u000a?/g, '\n')
      // if no real newlines but there are escaped sequences like "\n", decode them
      if (!/\n/.test(out) && /\\n/.test(out)) out = out.replace(/\\n/g, '\n')
      if (/\\t/.test(out)) out = out.replace(/\\t/g, '\t')
      return out
    }
    let systemPrompt = normalizePrompt(resolved?.system_prompt)
    let model = resolved?.model
    const toNumber = (v, fb) => {
      const raw = (v === undefined || v === null) ? fb : v
      const n = typeof raw === 'string' ? Number(raw) : raw
      return (typeof n === 'number' && !Number.isNaN(n)) ? n : fb
    }
    // Normalize numeric fields (pg NUMERIC comes as string)
    let temperature = toNumber(resolved?.temperature, 1.0)
    let top_p = toNumber(resolved?.top_p, 1.0)
    let max_output_tokens = resolved?.max_output_tokens !== undefined && resolved?.max_output_tokens !== null
      ? toNumber(resolved.max_output_tokens, undefined)
      : undefined
    // Clamp to reasonable ranges
    temperature = Math.max(0, Math.min(2, temperature))
    top_p = Math.max(0, Math.min(1, top_p))
    let reasoningEffort = resolved?.reasoning_effort
    const openaiKey = resolved?.openai_api_key || openaiKeyHeader
    if (!openaiKey) return sendError(reply, 'OPENAI_UNAUTHORIZED', 'Missing key', 401)

    const input = [{ role: 'system', content: [{ type: 'input_text', text: systemPrompt }] }]
    for (const m of messages) {
      const role = m.author === 'assistant' ? 'assistant' : 'user'
      const type = role === 'assistant' ? 'output_text' : 'input_text'
      const content = []
      // If the message is a reply, add a separate compact quote line to preserve context (consistent for both roles)
      if (m.replyTo && (m.replyTo.text || (Array.isArray(m.replyTo.attachments) && m.replyTo.attachments.length))) {
        const quote = [m.replyTo.text, ...(m.replyTo.attachments||[]).map(a=>`[${a.type}]`)]
          .filter(Boolean)
          .join(' ')
          .slice(0, 300)
        content.push({ type, text: `[reply to ${m.replyTo.author}]: ${quote}` })
      }
      const txt = (m.text || '')
      if (txt) content.push({ type, text: txt })
      if (content.length === 0) content.push({ type, text: '' })
      input.push({ role, content })
    }

    // Debug: log a compact preview of the input to verify reply prefixes are present
    try {
      const input_preview = input.map(x => ({ role: x.role, text: (Array.isArray(x?.content)? x.content.map(c=>String(c?.text||'')).join('\n') : '').slice(0, 240) }))
      fastify.log.info({ route: 'gateway.respond', input_preview }, 'input_preview')
    } catch {}

    // Define strict JSON schema for automation actions output
    const automationJsonSchema = {
      type: 'object',
      additionalProperties: false,
      required: ['message', 'actions'],
      properties: {
        message: { type: 'string' },
        actions: {
          type: 'object',
          additionalProperties: false,
          required: ['send_photo', 'warmup_started', 'dialog_completed', 'block_user'],
          properties: {
            send_photo: { type: 'boolean' },
            warmup_started: { type: 'boolean' },
            dialog_completed: { type: 'boolean' },
            block_user: { type: 'boolean' }
          }
        }
      }
    }

    const payload = {
      model,
      input,
      user: `chat:${chat_id}`,
      temperature,
      top_p,
      text: {
        format: {
          type: 'json_schema',
          name: 'automation_actions_v1',
          schema: automationJsonSchema,
          strict: true
        }
      }
    }
    if (reasoningEffort) Object.assign(payload, { reasoning: { effort: String(reasoningEffort) } })
    if (max_output_tokens) Object.assign(payload, { max_output_tokens: Number(max_output_tokens) })

    // Long-running responses: allow up to ~3 minutes, single attempt to avoid duplicates
    const res = await callOpenAI({ openaiKey, payload, timeoutMs: 180000, maxAttempts: 1, logger: fastify.log, hardDeadlineMs: 190000 })
    if (!res.ok) {
      const code = res.status
      const errMsg = res?.data?.error?.message || 'Provider error'
      const errCode = code === 401 || code === 403 ? 'OPENAI_UNAUTHORIZED'
        : code === 429 ? 'OPENAI_RATE_LIMITED'
        : code === 400 || code === 422 ? 'BAD_REQUEST'
        : 'UPSTREAM'
      const http = code === 401 || code === 403 ? 401 : (code === 429 ? 429 : (code === 400 || code === 422 ? 400 : 502))
      logAttempt(fastify.log, { route: 'gateway.respond', attempt: -1, code, ms: Date.now() - started, note: 'final' })
      return sendError(reply, errCode, errMsg, http)
    }
    // Helpers: robust JSON extraction and validation guard
    function tryParseFirstJson(s) {
      if (!s || typeof s !== 'string') return null
      // fast path
      try { return JSON.parse(s) } catch {}
      // strip code fences if present
      const stripped = s.replace(/^```[a-zA-Z]*\n?|```$/g, '').trim()
      try { return JSON.parse(stripped) } catch {}
      // greedy search for first balanced JSON object
      const start = stripped.indexOf('{')
      const end = stripped.lastIndexOf('}')
      if (start >= 0 && end > start) {
        const candidate = stripped.slice(start, end + 1)
        try { return JSON.parse(candidate) } catch {}
      }
      return null
    }

    function validateAutomationJson(obj) {
      const errors = []
      if (!obj || typeof obj !== 'object') { errors.push('not_an_object'); return { ok: false, errors } }
      if (typeof obj.message !== 'string') errors.push('message_required')
      if (!obj.actions || typeof obj.actions !== 'object') errors.push('actions_required')
      const a = obj.actions || {}
      if (typeof a.send_photo !== 'boolean') errors.push('send_photo_boolean')
      if (typeof a.warmup_started !== 'boolean') errors.push('warmup_started_boolean')
      if (typeof a.dialog_completed !== 'boolean') errors.push('dialog_completed_boolean')
      if (typeof a.block_user !== 'boolean') errors.push('block_user_boolean')
      // Mutual exclusivity guard
      if (a.dialog_completed === true && a.block_user === true) errors.push('dialog_completed_and_block_user_mutually_exclusive')
      return { ok: errors.length === 0, errors }
    }

    const data = res.data
    let text = extractResponseText(data)
    let obj = tryParseFirstJson(text)
    let vjson = validateAutomationJson(obj)

    if (!vjson.ok) {
      // Soft retry: enforce formatting with an extra system instruction
      const retryInput = [
        ...input,
        { role: 'system', content: [{ type: 'input_text', text: 'FORMAT ENFORCEMENT: Reply with ONLY a single JSON object matching this exact schema, no code fences, no extra text: { "message": string, "actions": { "send_photo": boolean, "warmup_started": boolean, "dialog_completed": boolean, "block_user": boolean } }.' }] },
        { role: 'user', content: [{ type: 'input_text', text: 'Reformat your last reply into valid JSON only' }] }
      ]
      const retryPayload = { ...payload, input: retryInput }
      const res2 = await callOpenAI({ openaiKey, payload: retryPayload, timeoutMs: 60000, maxAttempts: 1, logger: fastify.log, hardDeadlineMs: 70000 })
      if (!res2.ok) {
        logAttempt(fastify.log, { route: 'gateway.respond', attempt: -2, code: res2.status, ms: Date.now() - started, note: 'retry_upstream' })
        return sendError(reply, 'UPSTREAM', 'Provider error on retry', 502)
      }
      const data2 = res2.data
      text = extractResponseText(data2)
      obj = tryParseFirstJson(text)
      vjson = validateAutomationJson(obj)
      if (!vjson.ok) {
        return sendError(reply, 'AI_BAD_JSON', 'Invalid JSON output', 422)
      }
    }

    const payloadOut = {
      reply: String(obj.message || ''),
      actions: {
        send_photo: Boolean(obj?.actions?.send_photo),
        warmup_started: Boolean(obj?.actions?.warmup_started),
        dialog_completed: Boolean(obj?.actions?.dialog_completed),
        block_user: Boolean(obj?.actions?.block_user)
      }
    }
    logFinish(fastify.log, { route: 'gateway.respond', ms: Date.now() - started, http: 200, code: 'OK' })
    return reply.send(payloadOut)
  })
}


