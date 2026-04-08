const DEFAULT_STATUS = {
  LICENSE_MISSING: 401,
  SESSION_EXPIRED: 401,
  LICENSE_REVOKED: 403,
  OPENAI_UNAUTHORIZED: 401,
  OPENAI_RATE_LIMITED: 429,
  BAD_REQUEST: 400,
  UPSTREAM: 502
}

export function sendError(reply, code, message, httpStatus) {
  const status = httpStatus || DEFAULT_STATUS[code] || 500
  return reply.code(status).send({ error: { code, message } })
}


