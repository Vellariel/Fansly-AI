import { request } from 'undici'

function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

export async function callOpenAI({ openaiKey, payload, timeoutMs = 40000, maxAttempts = 3, logger = console, hardDeadlineMs = 120000 }) {
  let attempt = 0
  const startedAt = Date.now()
  while (attempt < maxAttempts) {
    attempt++
    const ac = new AbortController()
    const t = setTimeout(() => ac.abort(), timeoutMs)
    try {
      const res = await request('https://api.openai.com/v1/responses', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ac.signal
      })
      clearTimeout(t)
      const data = await res.body.json()
      if (res.statusCode >= 200 && res.statusCode < 300 && !data?.error) {
        return { ok: true, status: res.statusCode, data }
      }
      const code = res.statusCode
      const retryable = code === 429 || code >= 500
      logger.warn({ attempt, code, ms: Date.now() - startedAt, error: data?.error?.message }, 'openai non-2xx')
      if (!retryable || attempt >= maxAttempts) {
        return { ok: false, status: code, data }
      }
      const backoff = Math.min(8000, 800 * Math.pow(2, attempt - 1)) + Math.floor(Math.random() * 300)
      await sleep(backoff)
    } catch (e) {
      clearTimeout(t)
      logger.warn({ attempt, ms: Date.now() - startedAt, error: String(e?.message || e) }, 'openai request failed')
      if (attempt >= maxAttempts) {
        return { ok: false, status: 502, data: { error: { message: 'timeout or network error' } } }
      }
      const backoff = Math.min(8000, 800 * attempt + Math.floor(Math.random() * 300))
      await sleep(backoff)
    }
    // Hard deadline for the whole operation
    if (Date.now() - startedAt > hardDeadlineMs) {
      return { ok: false, status: 504, data: { error: { message: 'deadline exceeded' } } }
    }
  }
  return { ok: false, status: 502, data: { error: { message: 'unreachable' } } }
}

export function extractResponseText(data) {
  const top = typeof data?.output_text === 'string' ? String(data.output_text) : ''
  if (top && top.trim()) return top
  const topText = typeof data?.text === 'string' ? String(data.text) : ''
  if (topText && topText.trim()) return topText
  const outputArr = Array.isArray(data?.output) ? data.output : []
  for (const o of outputArr) {
    if (o?.type === 'message' || o?.role === 'assistant') {
      const content = Array.isArray(o.content) ? o.content : []
      const outText = content.find(c => c?.type === 'output_text')?.text
      if (outText && String(outText).trim()) return String(outText)
      const plain = content.find(c => c?.type === 'text')?.text
      if (plain && String(plain).trim()) return String(plain)
    }
  }
  // Fallbacks for clients that expose Chat Completions-like shape
  const choice0 = Array.isArray(data?.choices) ? data.choices[0] : null
  const cmsg = choice0?.message?.content
  if (typeof cmsg === 'string' && cmsg.trim()) return cmsg
  // Generic string search fallback (last resort)
  try {
    const serialized = JSON.stringify(data)
    const m = serialized.match(/"(output_text|text)"\s*:\s*"([\s\S]*?)"/)
    if (m && m[2] && m[2].trim()) return JSON.parse(`"${m[2]}"`)
  } catch {}
  return ''
}


