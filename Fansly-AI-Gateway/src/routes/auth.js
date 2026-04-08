import crypto from 'crypto'
import { getActiveLicense, endActiveSessions, createSession } from '../db/pool.js'
import { sendError } from '../lib/errors.js'
import { logRequestStart, logFinish } from '../lib/logger.js'

export default async function authRoutes(fastify, opts) {
  const { pool, hmacLicense, clientVersion } = opts

  fastify.post('/auth/activate', async (req, reply) => {
    const started = Date.now()
    logRequestStart(fastify.log, req, 'auth.activate')
    const { license_key } = req.body || {}
    if (!license_key) return sendError(reply, 'BAD_REQUEST', 'license_key required', 400)
    if (!pool) {
      const session_id = cryptoRandomId()
      return reply.send({ session_id })
    }
    const lic = await getActiveLicense(pool, hmacLicense(license_key))
    if (!lic.ok) return sendError(reply, lic.error.code, lic.error.message, lic.status)
    await endActiveSessions(pool, lic.license.id)
    const session_id = cryptoRandomId()
    await createSession(pool, lic.license.id, session_id, req, clientVersion)
    const out = { session_id }
    logFinish(fastify.log, { route: 'auth.activate', ms: Date.now() - started, http: 200, code: 'OK' })
    return reply.send(out)
  })
}

function cryptoRandomId() {
  return 'sess_' + crypto.randomBytes(12).toString('hex')
}


