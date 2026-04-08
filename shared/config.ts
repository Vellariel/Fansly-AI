const rawBase = process.env.GATEWAY_BASE_URL || 'http://127.0.0.1:3000'
let normalized = rawBase.trim()
if (normalized.endsWith('/')) normalized = normalized.slice(0, -1)
try { new URL(normalized) } catch { normalized = 'http://127.0.0.1:3000' }
export const GATEWAY_BASE_URL: string = normalized



