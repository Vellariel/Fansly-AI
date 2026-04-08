import { safeJson } from './json'

export function mapGatewayError(raw: string): string {
  if (!raw) return 'Unknown error'
  try {
    const j = safeJson<any>(raw, null as any)
    const code = j?.error?.code as string | undefined
    const message = j?.error?.message as string | undefined
    if (code === 'OPENAI_UNAUTHORIZED') return 'OpenAI key is invalid'
    if (code === 'OPENAI_RATE_LIMITED') return 'OpenAI rate limited, try later'
    if (code === 'LICENSE_MISSING') return 'License is missing'
    if (code === 'SESSION_EXPIRED') return 'License session expired'
    if (code === 'LICENSE_REVOKED') return 'License is revoked'
    if (code?.startsWith('PROFILE_ID_INVALID_ALLOWED_')) return 'Profile ID allows only letters, digits, underscore and dash'
    if (code === 'BAD_REQUEST') return message || 'Bad request'
    if (code === 'UPSTREAM') return message || 'Upstream error'
    if (message) return message
    if (code) return code
  } catch {}
  return raw
}


