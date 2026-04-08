import type { Browser, BrowserContext, Page } from 'playwright-core'
import { chromium } from 'playwright-core'

/**
 * Start Dolphin Anty profile with retry logic
 * Dolphin Anty can be slow to respond, especially on first start or after restart
 */
export async function startAntyProfile(profileId: string): Promise<any> {
  const url = `http://localhost:3001/v1.0/browser_profiles/${encodeURIComponent(profileId)}/start?automation=1`
  
  // Try multiple times with increasing timeouts
  const attempts = [
    { timeout: 8000, delay: 0 },      // First attempt: 8s timeout, no delay
    { timeout: 12000, delay: 2000 },  // Second attempt: 12s timeout, 2s delay
    { timeout: 15000, delay: 3000 },  // Third attempt: 15s timeout, 3s delay
  ]
  
  let lastError: Error | null = null
  
  for (let i = 0; i < attempts.length; i++) {
    const { timeout, delay } = attempts[i]
    
    if (delay > 0) {
      await new Promise(resolve => setTimeout(resolve, delay))
    }
    
    try {
      const ac = new AbortController()
      const timer = setTimeout(() => ac.abort(), timeout)
      
      try {
        const res = await fetch(url, { signal: ac.signal })
        clearTimeout(timer)
        
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          
          // Check if profile is already running
          if (
            text.toLowerCase().includes('already running') ||
            text.toLowerCase().includes('already started') ||
            text.toLowerCase().includes('profile is running') ||
            res.status === 409
          ) {
            throw new Error('ANTY_PROFILE_ALREADY_RUNNING')
          }
          
          throw new Error(`Anty API returned ${res.status}: ${text}`)
        }
        
        const data = await res.json()
        
        // Wait a bit for profile to fully start before returning
        // This prevents race conditions when connecting CDP
        await new Promise(resolve => setTimeout(resolve, 1500))
        
        return data
      } finally {
        clearTimeout(timer)
      }
    } catch (e: any) {
      lastError = e
      
      // Don't retry if profile is already running - it's a permanent error
      if (e?.message === 'ANTY_PROFILE_ALREADY_RUNNING') {
        throw e
      }
      
      // Continue to next attempt unless it's the last one
      if (i < attempts.length - 1) {
        continue
      }
    }
  }
  
  // All attempts failed
  throw new Error('ANTY_UNAVAILABLE')
}

export async function stopAntyProfile(profileId: string): Promise<void> {
  const url = `http://localhost:3001/v1.0/browser_profiles/${encodeURIComponent(profileId)}/stop`
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), 5000)
  try {
    await fetch(url, { method: 'POST', signal: ac.signal }).catch(() => {})
  } catch {}
  finally { clearTimeout(t) }
}

export async function initBrowserAndPage(profileId: string): Promise<{ browser: Browser, context: BrowserContext, page: Page, wsEndpoint: string }> {
  const anty = await startAntyProfile(profileId)
  const wsEndpoint = `ws://127.0.0.1:${anty.automation.port}${anty.automation.wsEndpoint}`
  
  // Retry CDP connection - sometimes the port is not ready immediately
  let browser: Browser | null = null
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      browser = await chromium.connectOverCDP(wsEndpoint)
      break
    } catch (e) {
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 1500))
        continue
      }
      throw e
    }
  }
  
  if (!browser) throw new Error('Failed to connect to browser')
  
  // Create or reuse primary context
  const context: BrowserContext = browser.contexts()[0] || await browser.newContext()
  
  // Create our main page first and navigate with extended timeout for slow networks
  const page: Page = await context.newPage()
  await page.goto('https://fansly.com/messages', { 
    waitUntil: 'domcontentloaded',
    timeout: 90000 // 90 seconds for slow networks
  })
  
  // Immediately close other tabs only within this context (do not touch other contexts to avoid closing the whole browser)
  try {
    for (const p of context.pages()) {
      if (p !== page) { try { await p.close() } catch {} }
    }
    // Guard future popups in this context
    context.on('page', async (p: Page) => { if (p !== page) { try { await p.close() } catch {} } })
    page.on('popup', async (p: Page) => { try { await p.close() } catch {} })
  } catch {}
  return { browser, context, page, wsEndpoint }
}


