import fs from 'fs-extra'
import path from 'path'
import { GatewayRequestBody, GatewayResponseBody } from './types'
import { safeJson } from '../shared/json'

export class GatewayClient {
  constructor(private baseUrl: string, private licenseKey: string, private sessionId: string, private openAiKey: string, private logFile: string) {}

  private async log(line: any) {
    const text = typeof line === 'string' ? line : JSON.stringify(line)
    await fs.appendFile(this.logFile, `[${new Date().toISOString()}] ${text}\n`)
  }

  /**
   * Make a fetch request with retry logic for network failures
   * Retries on network errors and 5xx status codes, but not on 4xx
   */
  private async fetchWithRetry(url: string, options: RequestInit, maxAttempts: number = 3): Promise<Response> {
    let lastError: Error | null = null
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const controller = new AbortController()
        const timeout = setTimeout(() => controller.abort(), 90000) // 90 second timeout
        
        try {
          const res = await fetch(url, { 
            ...options, 
            signal: controller.signal 
          })
          clearTimeout(timeout)
          
          // If request succeeded or got 4xx error (client error - don't retry), return immediately
          if (res.ok || (res.status >= 400 && res.status < 500)) {
            return res
          }
          
          // 5xx errors - retry
          if (res.status >= 500) {
            const text = await res.text().catch(() => '')
            lastError = new Error(`Gateway returned ${res.status}: ${text}`)
            
            if (attempt < maxAttempts) {
              const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000) // Exponential backoff: 1s, 2s, 4s (max 5s)
              await this.log({ warn: 'gateway_5xx_retry', attempt, status: res.status, delay_ms: delay })
              await new Promise(resolve => setTimeout(resolve, delay))
              continue
            }
          }
          
          return res
        } finally {
          clearTimeout(timeout)
        }
      } catch (e: any) {
        lastError = e
        
        // Network errors - retry
        if (attempt < maxAttempts) {
          const delay = Math.min(1000 * Math.pow(2, attempt - 1), 5000)
          await this.log({ warn: 'gateway_network_retry', attempt, error: String(e?.message || e), delay_ms: delay })
          await new Promise(resolve => setTimeout(resolve, delay))
          continue
        }
      }
    }
    
    // All retries failed
    throw lastError || new Error('Gateway request failed after all retries')
  }

  async respond(body: GatewayRequestBody): Promise<GatewayResponseBody> {
    const startedAt = Date.now()
    await this.log({ outbound: body })
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-LICENSE-KEY': this.licenseKey,
      'X-LICENSE-SESSION': this.sessionId
    }
    // Send OpenAI key only if config_id is absent (backward compatibility mode)
    if (!body.config_id) headers['X-OPENAI-KEY'] = this.openAiKey
    
    const res = await this.fetchWithRetry(this.baseUrl + '/gateway/respond', {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    }, 3) // 3 attempts
    
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      await this.log({ error: 'gateway_failed', status: res.status, ms: Date.now() - startedAt, body: text })
      const code = this.extractCode(text)
      if (code === 'SESSION_EXPIRED' || code === 'LICENSE_REVOKED') {
        throw new FatalWorkerError(code)
      }
      throw new Error(text || `GATEWAY_${res.status}`)
    }
    const text = await res.text().catch(() => '')
    const data = safeJson<GatewayResponseBody>(text, {
      reply: '',
      actions: {
        send_photo: false,
        warmup_started: false,
        dialog_completed: false,
        block_user: false
      }
    } as any)
    await this.log({ inbound: data, status: res.status, ms: Date.now() - startedAt })
    return data
  }

  private extractCode(text: string | null): string | null {
    if (!text) return null
    const j = safeJson<any>(text, null as any)
    return j?.error?.code || null
  }
}

export class FatalWorkerError extends Error {}


