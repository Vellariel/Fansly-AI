export function logRequestStart(log, req, route) {
  log.info({ route, ip: req.ip }, 'start')
}

export function logAttempt(log, meta) {
  const { route, attempt, code, ms, note } = meta
  log.warn({ route, attempt, code, ms, note }, 'attempt')
}

export function logFinish(log, meta) {
  const { route, ms, http, code } = meta
  log.info({ route, ms, http, code }, 'finish')
}


