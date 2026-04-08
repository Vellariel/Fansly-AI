import fs from 'fs-extra'
import path from 'path'
import crypto from 'crypto'
import { selectors } from './selectors'
import { GatewayClient, FatalWorkerError } from './gateway'
import { ChatMessage } from './types'
import type { MassMessageJob } from '../shared/apiTypes'
import { GATEWAY_BASE_URL } from '../shared/config'
import type { Page } from 'playwright-core'
import { initBrowserAndPage, stopAntyProfile } from './browser'
import { IPC } from '../shared/ipc'

// Browser connection is handled in worker/browser.ts

const baseUrl = GATEWAY_BASE_URL

const TIMEOUTS = {
  messagesReadyMaxProbe: 15, // Increased: more probes for slow Fansly
  messagesReadyProbeDelayMs: 300, // Increased: more time between probes
  emptySleepBaseMs: 30000,
  emptySleepJitterMaxMs: 5000,
  waitNetworkIdle: 'networkidle' as const,
  chatFirstMessagesMaxWaitMs: Number(process.env.WORKER_CHAT_READY_TIMEOUT_MS || 90000), // Increased: 90s for first messages load
  chatReadyMaxWaitMs: Number(process.env.WORKER_CHAT_READY_TIMEOUT_MS || 90000), // Increased: 90s for chat ready
  scrollCyclesMax: 12,
  scrollDelayMs: 400,
  sendEnabledWaitMs: 25000, // Increased: 25s for send button to become enabled (Fansly is slow)
  sendConfirmWaitMs: 30000, // Increased: 30s for send confirmation (Fansly can be very slow)
  pageNavigationTimeoutMs: 90000, // 90s for page navigations
  selectorWaitTimeoutMs: 30000, // 30s for general selector waits
  massMessageModalTimeoutMs: 45000, // 45s for mass message modal operations
  dropdownMenuTimeoutMs: 15000, // 15s for dropdown menu operations (three dots menu, etc)
  modalWindowTimeoutMs: 20000, // 20s for modal window appearance/operations
  modalCloseTimeoutMs: 10000, // 10s for modal close operations
  listSelectModalTimeoutMs: 25000, // 25s for list selection modals (can be slow to load lists)
  uiElementTimeoutMs: 12000, // 12s for general UI elements (buttons, icons, etc)
  dialogsContainerTimeoutMs: 30000, // 30s for dialogs container to load
  // Natural behavior delays
  hoverBeforeClickMs: { min: 100, max: 250 }, // Brief hover before clicking
  afterClickDelayMs: { min: 300, max: 600 }, // Pause after click for UI to respond
  betweenActionsMs: { min: 200, max: 400 }, // Small pause between sequential actions
  beforeImportantActionMs: { min: 400, max: 700 }, // Longer pause before important actions
}

const DEBUG = process.env.WORKER_DEBUG === '1'
const SEND_PHOTO_ALBUM = String(process.env.WORKER_SEND_PHOTO_ALBUM || '').trim()
const SEND_PHOTO_FILES = String(process.env.WORKER_SEND_PHOTO_FILES || '')
  .split(',')
  .map(v => v.trim())
  .filter(Boolean)
const SEND_PHOTO_PRESET = String(process.env.WORKER_SEND_PHOTO_PRESET || '').trim()

function nowIso(): string { return new Date().toISOString() }
function escapeRegExp(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

// Helper: random delay within a range for natural behavior
function randomDelay(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min))
}

// Helper: smooth click with hover and delay
async function smoothClick(
  locator: any, 
  options: { 
    hoverBefore?: boolean
    delayAfter?: boolean
    clickDelay?: number
  } = {}
): Promise<void> {
  const { hoverBefore = true, delayAfter = true, clickDelay = randomDelay(40, 80) } = options
  const target = (locator && typeof locator.first === 'function') ? locator.first() : locator
  
  // Scroll into view first
  try { await target.scrollIntoViewIfNeeded({ timeout: 2000 }) } catch {}
  
  // Hover before click for natural feel
  if (hoverBefore) {
    try { 
      await target.hover({ timeout: 1000 }) 
      await new Promise(r => setTimeout(r, randomDelay(TIMEOUTS.hoverBeforeClickMs.min, TIMEOUTS.hoverBeforeClickMs.max)))
    } catch {}
  }
  
  // Click with delay
  await target.click({ delay: clickDelay })
  
  // Pause after click for UI to respond
  if (delayAfter) {
    await new Promise(r => setTimeout(r, randomDelay(TIMEOUTS.afterClickDelayMs.min, TIMEOUTS.afterClickDelayMs.max)))
  }
}

// Helper: pause between actions
async function pauseBetweenActions(): Promise<void> {
  await new Promise(r => setTimeout(r, randomDelay(TIMEOUTS.betweenActionsMs.min, TIMEOUTS.betweenActionsMs.max)))
}

// Helper: pause before important action
async function pauseBeforeImportantAction(): Promise<void> {
  await new Promise(r => setTimeout(r, randomDelay(TIMEOUTS.beforeImportantActionMs.min, TIMEOUTS.beforeImportantActionMs.max)))
}

// Recent deduplication of trailing user block per chat
const RECENT_SIG_TTL_MS = 5 * 60 * 1000
const recentUserBlockSigByChat = new Map<string, { sig: string, t: number }>()
const inProgressSigByChat = new Map<string, { sig: string, t: number }>()

function computeSha1(input: string): string {
  return crypto.createHash('sha1').update(input).digest('hex')
}

function normalizeTextForSig(text: string): string {
  const t = String(text || '')
  return t.replace(/\s+/g, ' ').trim().toLowerCase()
}

function signatureForUserBlock(block: ChatMessage[]): string {
  const parts: string[] = []
  for (const m of block) {
    const markers = Array.isArray(m.attachments) ? m.attachments.map(a => `[${a.type}]`).join(' ') : ''
    const txt = (m.text || '') + (markers ? (m.text ? ' ' : '') + markers : '')
    parts.push(normalizeTextForSig(txt))
  }
  const joined = parts.join('\n')
  return 'v1:' + computeSha1(joined)
}

function getTrailingUserBlock(messages: ChatMessage[]): ChatMessage[] {
  const out: ChatMessage[] = []
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]
    if (m.author !== 'user') break
    out.push(m)
  }
  return out.reverse()
}

async function setTextareaValue(page: Page, selector: string, value: string): Promise<void> {
  const ta = page.locator(selector)
  await ta.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
  await ta.scrollIntoViewIfNeeded().catch(() => {})
  
  // Smooth click with brief hover
  try {
    await ta.hover({ timeout: 500 })
    await page.waitForTimeout(randomDelay(80, 150))
  } catch {}
  
  await ta.click({ delay: randomDelay(30, 60) })
  await page.waitForTimeout(randomDelay(100, 200))
  
  // Set value without pressing Enter to avoid accidental sends on newline
  await ta.evaluate((el, val) => {
    const elem = el as HTMLTextAreaElement
    try { elem.focus() } catch {}
    elem.value = ''
    elem.dispatchEvent(new Event('input', { bubbles: true }))
    elem.value = String(val || '')
    elem.dispatchEvent(new Event('input', { bubbles: true }))
  }, value)
}

function normalizeReply(raw: string): string {
  let out = String(raw || '')
  // unify CRLF/CR to LF
  out = out.replace(/\r\n?|\u000d\u000a?/g, '\n')
  // decode escaped "\n" sequences into newlines when present
  if (/\\n/.test(out)) out = out.replace(/\\n/g, '\n')
  return out
}

function splitReplyIntoSegments(reply: string): string[] {
  const norm = normalizeReply(reply)
  // Split on one or more newlines; trim and drop empty parts
  return norm.split(/\n+/).map(s => s.trim()).filter(Boolean)
}

async function appendLog(logFile: string, data: any) {
  // Backward-compatible path; respect DEBUG flag for noisy steps
  if (!DEBUG && data && (data.step === 'messages_probe' || data.step === 'messages_scroll_tick')) return
  const text = typeof data === 'string' ? data : JSON.stringify(data)
  await fs.appendFile(logFile, `[${new Date().toISOString()}] ${text}\n`)
}

async function measure<T>(logFile: string, step: string, fn: () => Promise<T>): Promise<T> {
  const start = Date.now()
  try {
    const out = await fn()
    await appendLog(logFile, { step, ms: Date.now() - start })
    return out
  } catch (e) {
    await appendLog(logFile, { step, ms: Date.now() - start, error: String((e as any)?.message || e) })
    throw e
  }
}

// initBrowserAndPage moved to browser.ts

/**
 * Rotate log file: keep last N runs, add separator for new run
 */
async function rotateLog(logFile: string, keepRuns: number = 3): Promise<void> {
  try {
    const exists = await fs.pathExists(logFile)
    if (!exists) {
      // New log file - start fresh
      const separator = '='.repeat(80)
      await fs.writeFile(logFile, `${separator}\n[${nowIso()}] ===== NEW RUN START =====\n${separator}\n\n`, 'utf8')
      return
    }
    
    const content = await fs.readFile(logFile, 'utf8')
    const separator = '='.repeat(80)
    
    // Split by separator lines to identify runs
    const parts = content.split(separator).filter(p => p.trim())
    
    // Each run is between separators, keep last N-1 runs
    const keptParts = parts.slice(-(keepRuns - 1) * 2) // Each run has 2 parts (header + content)
    
    // Build new content with kept runs + new run separator
    let newContent = ''
    if (keptParts.length > 0) {
      newContent = separator + keptParts.join(separator) + separator + '\n'
    }
    newContent += `${separator}\n[${nowIso()}] ===== NEW RUN START =====\n${separator}\n\n`
    
    await fs.writeFile(logFile, newContent, 'utf8')
  } catch (e) {
    // Fallback: start fresh on any error
    const separator = '='.repeat(80)
    await fs.writeFile(logFile, `${separator}\n[${nowIso()}] ===== NEW RUN START =====\n${separator}\n\n`, 'utf8')
  }
}

async function run() {
  const uid = process.argv[2]
  if (!uid) throw new Error('WORKER_UID_REQUIRED')
  const env = await loadEnv()
  const logFile = process.env.WORKER_LOG_FILE || path.join(process.cwd(), 'logs', `worker-${uid}.log`)
  await fs.ensureFile(logFile)
  
  // Append separator for new run, keep last 3 runs
  await rotateLog(logFile, 3)

  const profileId = env[`PROFILE_ID__${uid}`]
  const configId = process.env.WORKER_CONFIG_ID || env[`CONFIG_ID__${uid}`] || ''
  const licenseKey = env['LICENSE_KEY']
  const sessionId = process.env.WORKER_SESSION_ID || ''
  const openAiKey = env['OPENAI_API_KEY'] || ''
  if (!profileId) throw new Error('PROFILE_ID_REQUIRED')
  if (!licenseKey || !sessionId) throw new Error('SECRETS_MISSING')

  await appendLog(logFile, { start: { uid, profileId } })

  // Start Anty profile and obtain CDP endpoint
  const { browser, context, page, wsEndpoint } = await initBrowserAndPage(profileId)
  await appendLog(logFile, { anty: { wsEndpoint } })

  const gateway = new GatewayClient(baseUrl, licenseKey, sessionId, openAiKey, logFile)

  // Graceful exit when browser/profile is closed by user
  browser.on('disconnected', async () => {
    await appendLog(logFile, { info: 'browser_disconnected', reason: 'User closed Dolphin Anty profile' })
    process.exit(0) // Graceful exit
  })
  context.on('close', async () => {
    await appendLog(logFile, { info: 'context_closed', reason: 'Browser context closed' })
    process.exit(0) // Graceful exit
  })
  page.on('close', async () => {
    await appendLog(logFile, { info: 'page_closed', reason: 'Browser page closed' })
    process.exit(0) // Graceful exit
  })

  let shouldStop = false
  const handleSigterm = async () => { try { shouldStop = true; if (profileId) await stopAntyProfile(profileId) } catch {} }
  process.on('SIGTERM', handleSigterm)
  try {
    while (true) {
      if (shouldStop) { await appendLog(logFile, { info: 'graceful_stop' }); break }
      // Check/execute mass message job before normal iteration
      try {
        const job = await requestMainNextJob(uid)
        if (job && job.id) {
          await appendLog(logFile, { step: 'mass_message_job_found', job_id: job.id, planned_at: job.plannedAtUtc })

          try {
            await withLeaseExtension(job.id, uid, async () => {
              await ensureOnMessages(page)
              const payload = await loadMassMessagePayload(job.tableId, job.ruleId)
              
              // Cleanup old mass messages if enabled
              if (payload.autoCleanup) {
                try {
                  await appendLog(logFile, { step: 'cleanup_mass_messages_start', worker_uid: uid })
                  await deletePreviousMassMessages(page, uid, logFile)
                  await appendLog(logFile, { step: 'cleanup_mass_messages_completed', worker_uid: uid })
                } catch (e: any) {
                  const msg = String(e?.message || e)
                  await appendLog(logFile, { 
                    fatal: true,
                    error: 'cleanup_mass_messages_failed', 
                    worker_uid: uid, 
                    error_message: msg
                  })
                  // Stop worker on cleanup failure to prevent spam
                  throw new FatalWorkerError(`Mass message cleanup failed: ${msg}. Worker stopped to prevent spam.`)
                }
              }
              
              await performMassMessageFlow(page, payload, logFile)
              
              // Add to cache after successful send
              // Cache is always updated regardless of autoCleanup setting
              // This ensures we can track mass message history for future cleanup
              try {
                await addToCacheRpc(uid, job.tableId, job.ruleId, payload.text, {
                  album: payload.album,
                  fileNames: payload.fileNames
                })
                await appendLog(logFile, { 
                  step: 'mass_message_cached', 
                  worker_uid: uid, 
                  rule_id: job.ruleId,
                  text_length: payload.text.length
                })
              } catch (e: any) {
                await appendLog(logFile, { 
                  warn: 'mass_message_cache_failed', 
                  worker_uid: uid,
                  error: String(e?.message || e),
                  message: 'Cache failure is not critical, mass message was sent successfully'
                })
              }
            })
            await completeMainJob(job.id)
            await appendLog(logFile, { step: 'mass_message_job_completed', job_id: job.id })
          } catch (e: any) {
            const msg = String(e?.message || e)
            await appendLog(logFile, { 
              fatal: true,
              error: 'mass_message_job_failed', 
              job_id: job.id, 
              error_message: msg 
            })
            try { await failMainJob(job.id, msg) } catch {}
            
            // ANY error in mass message flow should stop the worker to prevent spam/unwanted actions
            // Wrap non-fatal errors in FatalWorkerError
            if (e instanceof FatalWorkerError) {
              throw e // Already fatal
            } else {
              throw new FatalWorkerError(`Mass message job failed: ${msg}. Worker stopped to prevent spam.`)
            }
          } finally {
            // Prefer smooth return without full reload
            try {
              // Close mass message modal if still open
              const modalOpen = await page.$('app-new-message-modal.active-modal').then(el => !!el).catch(() => false)
              if (modalOpen) {
                try {
                  await pauseBetweenActions()
                  const closeIcon = page.locator('app-new-message-modal.active-modal div.modal-header div.actions i').first()
                  await smoothClick(closeIcon, { hoverBefore: true, delayAfter: true })
                } catch {}
                await page.locator('app-new-message-modal.active-modal').waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).catch(() => {})
              }

              // If not on messages route, try UI navigation first
              const onMessages = page.url().includes('/messages')
              if (!onMessages) {
                try {
                  await pauseBetweenActions()
                  const messagesIcon = page.locator(selectors.nav.messagesIcon)
                  await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
                  await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
                  await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
                } catch {}
              }

              // As final step ensure list is ready; fallback to full reload only if needed
              try {
                await ensureMessagesReady(page)
              } catch {
                await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
                await ensureMessagesReady(page)
              }
            } catch {}
          }
        }
      } catch (e: any) {
        await appendLog(logFile, { warn: 'mass_message_job_check_failed', error: String(e?.message || e) })
        // Re-throw FatalWorkerError to stop the entire worker
        if (e instanceof FatalWorkerError) {
          throw e
        }
      }
      const loopStartedAt = Date.now()
      const currentUrl = page.url()
      if (!currentUrl.includes('/messages')) {
        await appendLog(logFile, { step: 'goto_messages' })
        // Retry navigation on timeout/network errors
        let navSuccess = false
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
            await ensureMessagesReady(page)
            navSuccess = true
            break
          } catch (e) {
            await appendLog(logFile, { warn: 'goto_messages_retry', attempt, error: String((e as any)?.message || e) })
            if (attempt < 2) {
              await page.waitForTimeout(3000) // Wait 3s before retry
            }
          }
        }
        if (!navSuccess) {
          // If navigation still fails after retries, wait and continue to next iteration
          await appendLog(logFile, { warn: 'goto_messages_failed_after_retries', action: 'sleep_and_retry' })
          await page.waitForTimeout(10000)
          continue
        }
      } else {
        await appendLog(logFile, { step: 'on_messages' })
        await ensureMessagesReady(page)
      }
      // close other tabs on messages screen
      for (const p of context.pages()) if (p !== page) await p.close().catch(() => {})

      // gather unread dialogs (visible only) and pick lowest visible without scrolling
      const unreadHandles = await page.$$(selectors.dialogs.item)
      let chosenHandle: any = null
      let maxTop = -Infinity
      for (const handle of unreadHandles) {
        const top = await handle.evaluate((el: Element) => {
          const badge = (el as Element).querySelector('div.badge')
          if (!badge) return null
          const container = (document.querySelector('div.message-list.noselect') as Element | null)
          const r = (el as Element).getBoundingClientRect()
          const cr = container ? container.getBoundingClientRect() : null
          const visible = cr ? r.top < cr.bottom && r.bottom > cr.top : (r.top >= 0 && r.top < window.innerHeight)
          return visible ? r.top : null
        })
        if (typeof top === 'number' && top > maxTop) {
          maxTop = top
          chosenHandle = handle
        }
      }
      if (!chosenHandle) {
        const jitter = Math.floor(Math.random() * TIMEOUTS.emptySleepJitterMaxMs)
        await appendLog(logFile, { info: 'no_unread_sleep', ms: TIMEOUTS.emptySleepBaseMs + jitter })
        await page.waitForTimeout(TIMEOUTS.emptySleepBaseMs + jitter)
        // Refresh dialogs via in-page refresh icon instead of full reload
        let refreshSuccess = false
        try {
          // Smooth click on refresh icon
          await pauseBetweenActions()
          const refreshIcon = page.locator(selectors.nav.refreshIcon)
          await smoothClick(refreshIcon, { hoverBefore: true, delayAfter: true })
          // Wait for list container to re-stabilize with extended timeout
          await page.waitForTimeout(randomDelay(1800, 2400)) // Give Fansly time to start loading
          await ensureMessagesReady(page)
          // Короткая проверка появления бейджей непрочитанных
          await page.waitForFunction(() => {
            const list = document.querySelector('div.message-list.noselect')
            if (!list) return false
            return Array.from(list.querySelectorAll('a')).some(el => !!el.querySelector('div.badge'))
          }, { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          refreshSuccess = true
          // Повторно собрать видимые непрочитанные
          const items = await page.$$(selectors.dialogs.item)
          for (const handle of items) {
            const top = await handle.evaluate((el: Element) => {
              const badge = (el as Element).querySelector('div.badge')
              if (!badge) return null
              const container = (document.querySelector('div.message-list.noselect') as Element | null)
              const r = (el as Element).getBoundingClientRect()
              const cr = container ? container.getBoundingClientRect() : null
              const visible = cr ? r.top < cr.bottom && r.bottom > cr.top : (r.top >= 0 && r.top < window.innerHeight)
              return visible ? r.top : null
            })
            if (typeof top === 'number' && top > (maxTop)) { maxTop = top; chosenHandle = handle }
          }
          if (!chosenHandle) {
            // No unread dialogs found - this is normal, not an error
            await appendLog(logFile, { info: 'no_unread_after_refresh', message: 'No unread dialogs found after refresh - normal behavior' })
            refreshSuccess = false // Trigger fallback reload
          }
        } catch (e) {
          const errorMsg = String((e as any)?.message || e)
          // Only log as warning if it's a real error (not just absence of dialogs)
          await appendLog(logFile, { warn: 'refresh_icon_failed', error: errorMsg })
          // Fallback to full reload if refresh icon flow fails, with retry
          for (let attempt = 1; attempt <= 2; attempt++) {
            try {
              await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
              await ensureMessagesReady(page)
              break
            } catch (navErr) {
              await appendLog(logFile, { warn: 'fallback_goto_retry', attempt, error: String((navErr as any)?.message || navErr) })
              if (attempt < 2) {
                await page.waitForTimeout(5000)
              }
            }
          }
        }
        if (!chosenHandle) continue
      }

      await appendLog(logFile, { step: 'open_dialog' })
      
      // Pause before opening dialog (natural behavior)
      await pauseBeforeImportantAction()
      
      // Click with retry for slow UI response
      let dialogOpened = false
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          // Smooth click with hover
          const dialogLocator = page.locator(selectors.dialogs.item).filter({ has: page.locator(selectors.dialogs.badge) }).first()
          await smoothClick(dialogLocator, { hoverBefore: true, delayAfter: true })
          
          await measure(logFile, 'wait_chat_container', async () => {
            await page.waitForLoadState(TIMEOUTS.waitNetworkIdle)
            await page.waitForSelector(selectors.chat.container, { timeout: TIMEOUTS.chatReadyMaxWaitMs })
          })
          const containerFound = await page.$(selectors.chat.container).then(el => !!el).catch(() => false)
          if (containerFound) {
            dialogOpened = true
            break
          }
        } catch (e) {
          await appendLog(logFile, { warn: 'dialog_open_attempt_failed', attempt, error: String((e as any)?.message || e) })
          if (attempt < 2) {
            await page.waitForTimeout(2000) // Wait before retry
          }
        }
      }
      
      if (!dialogOpened) {
        await appendLog(logFile, { warn: 'dialog_open_failed', action: 'return_to_messages' })
        // Try UI navigation first before full reload
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {
          // Fallback to reload only if UI navigation fails
          await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
          await ensureMessagesReady(page).catch(() => {})
        }
        continue
      }
      await appendLog(logFile, { step: 'chat_container_ready' })
      // Ensure chat fully ready before proceeding
      try {
        await measure(logFile, 'ensure_chat_ready', async () => {
          await ensureChatReady(page)
        })
        await appendLog(logFile, { step: 'chat_ready' })
      } catch {
        await appendLog(logFile, { warn: 'chat_ready_timeout', action: 'return_to_messages' })
        // Try UI navigation first
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {
          // Fallback to reload only if UI navigation fails
          await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
          await ensureMessagesReady(page).catch(() => {})
        }
        continue
      }

      // close other tabs in context
      for (const p of context.pages()) if (p !== page) await p.close().catch(() => {})

      // load messages: scroll chat container up until count stabilizes or reach 50
      // Adaptive strategy: start with short delays, escalate if messages stop loading
      let lastCount = -1
      let stableRepeats = 0
      const maxCycles = 25 // Increased to handle slow Fansly loading
      for (let i = 0; i < maxCycles; i++) {
        const count = await page.$$eval(selectors.chat.messageCollection, (els: Element[]) => els.length)
        await appendLog(logFile, { step: 'messages_scroll_tick', i, count, stable: stableRepeats })
        
        // Stop if we reached target
        if (count >= 50) break
        
        // Track stability
        const isStable = (count === lastCount)
        if (isStable) { 
          stableRepeats++
          // Give up after 4 stable checks with escalating delays
          if (stableRepeats >= 4) break
        } else { 
          stableRepeats = 0 
        }
        lastCount = count
        
        // Scroll up
        try {
          const stepPx = - (900 + Math.floor(Math.random() * 500)) // 900..1400px upward
          const dur = 220 + Math.floor(Math.random() * 150) // 220..370ms (more smooth)
          await smoothScrollBy(page, stepPx, dur)
        } catch {}
        
        // Adaptive delay: escalate based on stability
        // Fast site: ~400-600ms per cycle
        // Slow site: escalates to 1500-2000ms after multiple stable checks
        let delayMs: number
        if (stableRepeats === 0) {
          // Messages are loading - short delay
          delayMs = randomDelay(400, 600)
        } else if (stableRepeats === 1) {
          // First stable check - medium delay, give Fansly more time
          delayMs = randomDelay(800, 1200)
        } else if (stableRepeats === 2) {
          // Second stable check - longer delay for slow Fansly
          delayMs = randomDelay(1500, 2000)
        } else {
          // Third+ stable check - max delay, final attempt
          delayMs = randomDelay(2000, 2500)
        }
        
        await page.waitForTimeout(delayMs)
      }

      // Keep view state as-is here; we'll return to bottom right before sending

      const chatId = await page.evaluate(() => location.pathname.split('/').pop() || String(Date.now()))
      const windowMessages = await measure(logFile, 'collect_window_messages', () => collectWindowMessages(page))
      await appendLog(logFile, { step: 'collected_messages', chat_id: chatId, count: windowMessages.length })
      if (windowMessages.length === 0) {
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {}
        continue
      }
      const last = windowMessages[windowMessages.length - 1]
      if (last.author !== 'user') {
        await appendLog(logFile, 'last message is not from user, skip dialog')
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {}
        continue
      }

      // Deduplicate trailing user block to avoid double sends on multi-line or multi-paragraph messages
      const trailingUserBlock = getTrailingUserBlock(windowMessages)
      const blockSig = signatureForUserBlock(trailingUserBlock)
      const nowTs = Date.now()
      const inProg = inProgressSigByChat.get(chatId)
      if (inProg && inProg.sig === blockSig && (nowTs - inProg.t) < RECENT_SIG_TTL_MS) {
        await appendLog(logFile, { info: 'dedupe_skip_in_progress', chat_id: chatId })
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {}
        continue
      }
      const recent = recentUserBlockSigByChat.get(chatId)
      if (recent && recent.sig === blockSig && (nowTs - recent.t) < RECENT_SIG_TTL_MS) {
        await appendLog(logFile, { info: 'dedupe_skip_recent', chat_id: chatId })
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {}
        continue
      }
      inProgressSigByChat.set(chatId, { sig: blockSig, t: nowTs })

      // Render attachments as textual markers for model visibility
      const renderedMessages: ChatMessage[] = windowMessages.map(m => {
        const markers = (m.attachments || []).map(a => `[${a.type}]`).join(' ')
        const text = (m.text || '') + (markers ? (m.text ? ' ' : '') + markers : '')
        return { ...m, text }
      })
      // Dispatch Gateway request first
      const respondPromise = measure(logFile, 'gateway_respond', () => gateway.respond({ chat_id: chatId, profile_id: profileId, config_id: configId || undefined, messages: renderedMessages }))

      // After request is sent, return viewport to bottom for visual consistency
      try {
        await appendLog(logFile, { step: 'scroll_back_bottom_after_dispatch', chat_id: chatId })
        await scrollToBottom(page)
      } catch {}

      let resp = await respondPromise
      await appendLog(logFile, { step: 'gateway_respond_done', chat_id: chatId })
      // Validate gateway reply shape
      if (!resp || typeof resp.reply !== 'string') {
        await appendLog(logFile, { warn: 'invalid_gateway_reply_shape', action: 'soft_exit' })
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await ensureOnMessages(page).catch(() => {})
        } catch {}
        continue
      }
      if (!resp.reply || !resp.reply.trim()) {
        await appendLog(logFile, { warn: 'empty_reply', action: 'soft_exit' })
        // Perform any requested actions even without a text reply
        try {
          if (resp.actions && resp.actions.dialog_completed === true) {
            await appendLog(logFile, { step: 'dialog_completed_start', chat_id: chatId })
            await performDialogCompleted(page, logFile)
            await appendLog(logFile, { step: 'dialog_completed_done', chat_id: chatId })
          }
        } catch (e) {
          await appendLog(logFile, { warn: 'dialog_completed_failed', error: String((e as any)?.message || e) })
        }
        try {
          if (resp.actions && resp.actions.block_user === true) {
            await appendLog(logFile, { step: 'block_user_start', chat_id: chatId })
            await performBlockUser(page, logFile)
            await appendLog(logFile, { step: 'block_user_done', chat_id: chatId })
          }
        } catch (e) {
          await appendLog(logFile, { warn: 'block_user_failed', error: String((e as any)?.message || e) })
        }
        // Exit to messages via UI, then hard fallback to URL
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await ensureOnMessages(page)
        } catch {
          try {
            await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
            await ensureMessagesReady(page)
          } catch {}
        }
        continue
      }

      // If requested, attach media from vault in chat before typing
      try {
        if (resp.actions && resp.actions.send_photo === true) {
          await appendLog(logFile, { step: 'send_photo_start', chat_id: chatId })
          if (!SEND_PHOTO_ALBUM && SEND_PHOTO_FILES.length === 0) {
            await appendLog(logFile, {
              warn: 'send_photo_skipped_missing_config',
              message: 'Set WORKER_SEND_PHOTO_ALBUM and/or WORKER_SEND_PHOTO_FILES to enable media attachment.'
            })
          } else {
            await attachMediaFromVaultInChat(page, logFile, {
              album: SEND_PHOTO_ALBUM,
              fileNames: SEND_PHOTO_FILES,
              permissionsPreset: SEND_PHOTO_PRESET
            })
            await appendLog(logFile, { step: 'send_photo_done', chat_id: chatId })
          }
        }
      } catch (e) {
        await appendLog(logFile, { warn: 'send_photo_failed', error: String((e as any)?.message || e) })
      }

      // Split model reply by newlines into multiple messages and send sequentially
      const segments = splitReplyIntoSegments(resp.reply)
      await appendLog(logFile, { step: 'send_reply', chat_id: chatId, size: resp.reply?.length || 0, segments: segments.length })
      let allSent = true
      for (let idx = 0; idx < Math.max(1, segments.length); idx++) {
        const part = segments[idx] || resp.reply
        let sent = false
        
        // Single attempt - with increased timeouts, retry would risk duplicate messages
        try {
          const hasTextarea = await page.$(selectors.composer.textarea)
          await appendLog(logFile, { step: 'send_probe', part_idx: idx, hasTextarea: !!hasTextarea })
          if (!hasTextarea) throw new Error('composer_textarea_missing')
          // Safe input for this segment
          await appendLog(logFile, { step: 'type_safe_start', part_idx: idx, len: part.length })
          await setTextareaValue(page, selectors.composer.textarea, '')
          await typeHumanLike(page, selectors.composer.textarea, part)
          await appendLog(logFile, { step: 'type_safe_done', part_idx: idx })
          // Pause before sending (natural thinking time)
          await pauseBeforeImportantAction()
          await page.waitForTimeout(randomDelay(600, 1000))
          
          const canSendAppeared = await page.waitForSelector(selectors.composer.sendEnabled, { timeout: TIMEOUTS.sendEnabledWaitMs }).then(() => true).catch(() => false)
          if (!canSendAppeared) throw new Error('send_enabled_timeout')
          
          const beforeCount = await page.$$eval(selectors.chat.assistantMessage, (els: Element[]) => els.length).catch(() => 0)
          
          // Smooth click on send button
          const sendBtn = page.locator(selectors.composer.send)
          await smoothClick(sendBtn, { hoverBefore: true, delayAfter: true })
          await appendLog(logFile, { step: 'send_clicked', part_idx: idx })
          const ok = await page.waitForFunction(
            ({ sel, prev }) => {
              const els = Array.from(document.querySelectorAll(sel))
              return els.length > prev
            },
            { sel: selectors.chat.assistantMessage, prev: beforeCount },
            { timeout: TIMEOUTS.sendConfirmWaitMs }
          ).catch(() => false)
          if (!ok) throw new Error('confirmation_not_observed')
          sent = true
        } catch (e) {
          await appendLog(logFile, { warn: 'send_failed', part_idx: idx, error: String((e as any)?.message || e) })
          allSent = false
          break
        }
        
        if (!sent) { allSent = false; break }
        // Natural pause between segments to mimic human behavior
        if (idx < segments.length - 1) await page.waitForTimeout(randomDelay(550, 800))
      }
      if (!allSent) {
        await appendLog(logFile, { warn: 'send_failed_soft_exit_multi' })
        try { inProgressSigByChat.delete(chatId) } catch {}
        // Return to messages list via UI navigation
        try {
          await pauseBetweenActions()
          const messagesIcon = page.locator(selectors.nav.messagesIcon)
          await messagesIcon.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
          await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
          await page.waitForFunction(() => location.pathname.includes('/messages'), { timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
          await ensureMessagesReady(page).catch(() => {})
        } catch {}
        continue
      }

      // Mark this trailing user block processed
      recentUserBlockSigByChat.set(chatId, { sig: blockSig, t: Date.now() })
      inProgressSigByChat.delete(chatId)

      // If action warmup_started requested, perform list selection flow then save
      try {
        if (resp.actions && resp.actions.warmup_started === true) {
          await appendLog(logFile, { step: 'warmup_started_start', chat_id: chatId })
          await performWarmupStarted(page, logFile)
          await appendLog(logFile, { step: 'warmup_started_done', chat_id: chatId })
        }
      } catch (e) {
        await appendLog(logFile, { warn: 'warmup_started_failed', error: String((e as any)?.message || e) })
      }

      // If action dialog_completed requested, perform list selection flow then save
      try {
        if (resp.actions && resp.actions.dialog_completed === true) {
          await appendLog(logFile, { step: 'dialog_completed_start', chat_id: chatId })
          await performDialogCompleted(page, logFile)
          await appendLog(logFile, { step: 'dialog_completed_done', chat_id: chatId })
        }
      } catch (e) {
        await appendLog(logFile, { warn: 'dialog_completed_failed', error: String((e as any)?.message || e) })
      }

      // If action block_user requested, perform it after successful send
      try {
        if (resp.actions && resp.actions.block_user === true) {
          await appendLog(logFile, { step: 'block_user_start', chat_id: chatId })
          await performBlockUser(page, logFile)
          await appendLog(logFile, { step: 'block_user_done', chat_id: chatId })
        }
      } catch (e) {
        await appendLog(logFile, { warn: 'block_user_failed', error: String((e as any)?.message || e) })
      }

      await appendLog(logFile, { sent: true, chat_id: chatId, ms_total_loop: Date.now() - loopStartedAt })
      // Navigate back to messages via UI icon to avoid redundant reloads
      let backSuccess = false
      try {
        await pauseBetweenActions()
        await page.waitForSelector(selectors.nav.messagesIcon, { timeout: TIMEOUTS.uiElementTimeoutMs })
        await appendLog(logFile, { step: 'nav_icon_found' })
        
        // Smooth click on messages icon
        const messagesIcon = page.locator(selectors.nav.messagesIcon)
        await smoothClick(messagesIcon, { hoverBefore: true, delayAfter: true })
        // Treat ensureOnMessages as the success gate; if it throws, we fall back
        await ensureOnMessages(page)
        await appendLog(logFile, { step: 'back_to_messages_ui' })
        backSuccess = true
      } catch (e) {
        await appendLog(logFile, { warn: 'back_to_messages_ui_failed', error: String((e as any)?.message || e) })
      }
      
      // Fallback to full reload with retry if UI navigation failed
      if (!backSuccess) {
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            await appendLog(logFile, { step: 'back_to_messages_fallback_goto', attempt })
            await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
            await ensureMessagesReady(page)
            break
          } catch (e) {
            await appendLog(logFile, { warn: 'back_fallback_retry', attempt, error: String((e as any)?.message || e) })
            if (attempt < 2) {
              await page.waitForTimeout(5000)
            }
          }
        }
      }
    }
  } catch (err: any) {
    const msg = String(err?.message || err)
    await appendLog(logFile, { fatal: true, error: msg })
    // Attempt to stop Anty gracefully on fatal
    try { if (profileId) await stopAntyProfile(profileId) } catch {}
    try { if (process && process.send) process.send({ type: 'fatal', message: msg }) } catch {}
    if (err instanceof FatalWorkerError) process.exit(2)
    // Exit with specific code if Anty is unavailable to signal clean stop
    if (msg === 'ANTY_UNAVAILABLE') process.exit(3)
    // Exit with specific code if profile is already running
    if (msg === 'ANTY_PROFILE_ALREADY_RUNNING') process.exit(4)
    process.exit(1)
  } finally {
    try { await browser?.close?.() } catch {}
  }
}

type RpcPending = { resolve: (v: any) => void, reject: (e: any) => void, t: NodeJS.Timeout }
const rpcPending = new Map<number, RpcPending>()
let rpcSeq = 1
function rpcCall(op: string, payload: any): Promise<any> {
  const id = rpcSeq++
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => {
      rpcPending.delete(id)
      reject(new Error('RPC_TIMEOUT'))
    }, 30000) // Increased: 30s for RPC calls (jobs operations might be slow on disk I/O)
    rpcPending.set(id, { resolve, reject, t })
    try { process.send?.({ rpc: 'massMessages', id, op, ...payload }) } catch (e) { clearTimeout(t); rpcPending.delete(id); reject(e) }
  })
}
process.on('message', (msg: any) => {
  if (!msg || msg.rpc !== 'massMessages' || typeof msg.id !== 'number') return
  const pending = rpcPending.get(msg.id)
  if (!pending) return
  clearTimeout(pending.t)
  rpcPending.delete(msg.id)
  if (msg.ok) pending.resolve(msg.result)
  else pending.reject(new Error(String(msg.error || 'RPC_ERR')))
})

async function requestMainNextJob(workerUid: string): Promise<MassMessageJob | null> {
  try {
    const res = await rpcCall('jobs_next', { workerUid })
    return res || null
  } catch { return null }
}

async function completeMainJob(jobId: string): Promise<void> {
  try { await rpcCall('jobs_complete', { jobId }) } catch {}
}

async function failMainJob(jobId: string, error: string): Promise<void> {
  try { await rpcCall('jobs_fail', { jobId, error }) } catch {}
}

async function extendMainJob(jobId: string, workerUid: string, extendMs: number): Promise<void> {
  try { await rpcCall('jobs_extend', { jobId, workerUid, extendMs }) } catch {}
}

async function addToCacheRpc(workerUid: string, tableId: string, ruleId: string, text: string, metadata?: any): Promise<void> {
  try { 
    await rpcCall('cache_add', { workerUid, tableId, ruleId, text, metadata }) 
  } catch (e: any) {
    // Log cache errors but don't throw - cache is not critical for message sending
    console.error('[worker] Failed to add to cache:', String(e?.message || e))
  }
}

async function getCacheRpc(workerUid: string, limit?: number): Promise<Array<{ id: string, workerUid: string, tableId: string, ruleId: string, text: string, sentAt: string }>> {
  try {
    const res = await rpcCall('cache_get', { workerUid, limit })
    return Array.isArray(res) ? res : []
  } catch { return [] }
}

/**
 * Delete previous mass messages on Fansly
 * 
 * Steps:
 * 1) Navigate to https://fansly.com/creator/chat
 * 2) Click on "Broadcast Message Stats" tab (3rd tab)
 * 3) Find all mass messages matching cached texts
 * 4) Delete each found mass message
 * 5) Navigate back to https://fansly.com/messages
 * 
 * If mass message not found on Fansly - consider it success (already deleted)
 * 
 * @throws Error if deletion fails (worker will stop to prevent spam)
 */
async function deletePreviousMassMessages(page: Page, workerUid: string, logFile: string): Promise<void> {
  const startTime = Date.now()
  
  try {
    await appendLog(logFile, { 
      step: 'delete_mass_messages_start', 
      worker_uid: workerUid,
      timestamp: new Date().toISOString()
    })
    
    // Get mass messages to delete from cache (last 3 by default) for this worker
    const cacheEntries = await getCacheRpc(workerUid)
    if (cacheEntries.length === 0) {
      await appendLog(logFile, { 
        step: 'delete_mass_messages_no_cache', 
        worker_uid: workerUid,
        message: 'No cached mass messages to delete'
      })
      return
    }
    
    await appendLog(logFile, { 
      step: 'delete_mass_messages_cache_loaded', 
      worker_uid: workerUid, 
      count: cacheEntries.length,
      entries: cacheEntries.map(e => ({
        id: e.id,
        ruleId: e.ruleId,
        sentAt: e.sentAt,
        textPreview: e.text.substring(0, 50) + (e.text.length > 50 ? '...' : ''),
        textLength: e.text.length
      }))
    })
    
    // Step 1: Navigate to creator/chat
    await appendLog(logFile, { step: 'navigate_to_creator_chat' })
    await page.goto('https://fansly.com/creator/chat', { 
      waitUntil: TIMEOUTS.waitNetworkIdle, 
      timeout: TIMEOUTS.pageNavigationTimeoutMs 
    })
    await page.waitForLoadState(TIMEOUTS.waitNetworkIdle)
    await pauseBetweenActions()
    
    // Step 2: Click on "Broadcast Message Stats" tab (3rd tab)
    await appendLog(logFile, { step: 'click_mass_message_stats_tab' })
    const statsTab = page.locator('.tab-nav-items > div:nth-child(3)').first()
    await statsTab.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
    await smoothClick(statsTab, { hoverBefore: true, delayAfter: true })
    
    // Move cursor to left edge to avoid tooltips after tab click
    await page.mouse.move(50, 400)
    
    // Step 3: Wait for mass message history to load
    await appendLog(logFile, { step: 'wait_mass_message_history' })
    const historyContainer = page.locator('app-broadcast-message-history').first()
    await historyContainer.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
    await pauseBetweenActions()
    
    // Wait for mass messages list to stabilize
    const massMessagesList = page.locator('app-broadcast-message-history div.flex-col.margin-top-2.relative').first()
    await massMessagesList.waitFor({ state: 'attached', timeout: TIMEOUTS.uiElementTimeoutMs })
    
    // Check if there are any mass message items (page might be empty)
    const firstItem = page.locator('app-broadcast-message-history-item').first()
    const hasItems = await firstItem.isVisible().catch(() => false)
    
    if (!hasItems) {
      // Page is empty - no mass messages to delete (already cleaned or never existed)
      await appendLog(logFile, { 
        step: 'mass_message_page_empty', 
        worker_uid: workerUid,
        message: 'No mass messages found on page - already deleted or cache is stale'
      })
      return // Successfully complete - nothing to delete
    }
    
    // Wait for items to fully render
    await page.waitForTimeout(randomDelay(500, 800))
    
    // Step 4: Delete each cached mass message
    // Note: If multiple mass messages have same text, delete ALL of them
    let totalDeleted = 0
    let totalNotFound = 0
    
    for (const entry of cacheEntries) {
      const targetText = entry.text.trim()
      let deletedCountForEntry = 0
      
      // Delete all mass messages matching this text (loop until none found)
      // After each deletion DOM changes, so we search from beginning each time
      while (true) {
        const allItems = page.locator('app-broadcast-message-history-item')
        const count = await allItems.count()
        let foundMatch = false
        
        for (let i = 0; i < count; i++) {
          const item = allItems.nth(i)
          
          // Get text from .message-content div
          const messageContentDiv = item.locator('.message-content').first()
          const actualText = await messageContentDiv.textContent().catch(() => '')
          
          // Compare texts (exact match, trimmed)
          if ((actualText || '').trim() === targetText) {
            foundMatch = true
            
            await appendLog(logFile, { 
              step: 'mass_message_found_deleting', 
              cache_entry_id: entry.id
            })
            
            // Scroll into view
            await item.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {})
            await pauseBetweenActions()
            
            // Find delete button within this item
            const deleteBtn = item.locator('app-button-new').first()
            await deleteBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
            await smoothClick(deleteBtn, { hoverBefore: true, delayAfter: true })
            
            // Wait for confirmation modal
            const modal = page.locator('app-button-new-confirmation-modal.active-modal').first()
            await modal.waitFor({ state: 'visible', timeout: TIMEOUTS.modalWindowTimeoutMs })
            await page.waitForTimeout(randomDelay(300, 500))
            
            // Click "Yes" button
            const confirmBtn = modal.locator('.btn.solid-blue.large').first()
            await confirmBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
            await smoothClick(confirmBtn, { hoverBefore: true, delayAfter: true })
            
            // Wait for modal to close and item to disappear
            await modal.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).catch(() => {})
            await item.waitFor({ state: 'detached', timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
            await pauseBetweenActions()
            
            // Move cursor to left edge to avoid tooltips on next iteration
            await page.mouse.move(50, 400)
            
            deletedCountForEntry++
            totalDeleted++
            
            await appendLog(logFile, { 
              step: 'mass_message_deleted', 
              cache_entry_id: entry.id
            })
            
            // Exit inner for loop to restart search (DOM changed)
            break
          }
        }
        
        // If no match found in this iteration, all mass messages with this text are deleted
        if (!foundMatch) {
          break
        }
      }
      
      if (deletedCountForEntry === 0) {
        totalNotFound++
      }
    }
    
    await appendLog(logFile, { 
      step: 'delete_mass_messages_summary',
      total_deleted: totalDeleted,
      total_not_found: totalNotFound,
      total_processed: cacheEntries.length
    })
    
    // Step 5: Navigate back to messages
    await appendLog(logFile, { step: 'navigate_back_to_messages' })
    await page.goto('https://fansly.com/messages', { 
      waitUntil: TIMEOUTS.waitNetworkIdle, 
      timeout: TIMEOUTS.pageNavigationTimeoutMs 
    })
    await ensureMessagesReady(page)
    
    const duration = Date.now() - startTime
    await appendLog(logFile, { 
      step: 'delete_mass_messages_completed', 
      worker_uid: workerUid,
      duration_ms: duration,
      total_deleted: totalDeleted
    })
  } catch (e: any) {
    const msg = String(e?.message || e)
    const duration = Date.now() - startTime
    
    await appendLog(logFile, { 
      fatal: true,
      error: 'delete_mass_messages_error', 
      worker_uid: workerUid, 
      error_message: msg,
      error_type: e?.name || 'Error',
      duration_ms: duration,
      timestamp: new Date().toISOString()
    })
    
    // Re-throw to stop worker
    throw e
  }
}

async function ensureMessagesReady(page: Page): Promise<void> {
  await page.waitForLoadState(TIMEOUTS.waitNetworkIdle)
  await page.waitForSelector(selectors.dialogs.container, { timeout: TIMEOUTS.dialogsContainerTimeoutMs })
  // Wait for dialogs to stabilize with more probes for slow Fansly
  let prev = -1
  for (let i = 0; i < TIMEOUTS.messagesReadyMaxProbe; i++) {
    const count = await page.$$eval(selectors.dialogs.item, (els: Element[]) => els.length).catch(() => 0)
    if (count === prev) break
    prev = count
    await page.waitForTimeout(TIMEOUTS.messagesReadyProbeDelayMs)
  }
}

// ====== Mass Message (Phase 1) ======

type MassMessagePayload = {
  includeFollowers: boolean
  excludeOfflineUsers: boolean
  includeLists: string
  excludeLists: string
  text: string
  album: string
  fileNames: string[]
  permissionsPreset: string
  autoCleanup: boolean
}

async function loadMassMessagePayload(tableId: string, ruleId: string): Promise<MassMessagePayload> {
  try {
    const res = await rpcCall('payload_get', { tableId, ruleId })
    if (!res) throw new Error('MASS_MESSAGE_PAYLOAD_NOT_FOUND')
    return {
      includeFollowers: !!res.includeFollowers,
      excludeOfflineUsers: !!res.excludeOfflineUsers,
      includeLists: String(res.includeLists || ''),
      excludeLists: String(res.excludeLists || ''),
      text: String(res.text || ''),
      album: String(res.album || ''),
      fileNames: Array.isArray(res.fileNames) ? res.fileNames.map((x: any) => String(x || '')).filter(Boolean) : [],
      permissionsPreset: String(res.permissionsPreset || ''),
      autoCleanup: !!res.autoCleanup
    }
  } catch (e: any) {
    const msg = String(e?.message || e)
    if (msg.includes('TABLE_NOT_FOUND') || msg.includes('RULE_NOT_FOUND')) {
      throw new Error(msg)
    }
    throw new Error('MASS_MESSAGE_PAYLOAD_NOT_FOUND')
  }
}

async function ensureOnMessages(page: Page): Promise<void> {
  const currentUrl = page.url()
  if (!currentUrl.includes('/messages')) {
    // Retry navigation for reliability
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        await page.goto('https://fansly.com/messages', { waitUntil: TIMEOUTS.waitNetworkIdle, timeout: TIMEOUTS.pageNavigationTimeoutMs })
        await ensureMessagesReady(page)
        return
      } catch (e) {
        if (attempt < 2) {
          await page.waitForTimeout(3000)
        } else {
          throw e // Re-throw on final attempt
        }
      }
    }
  }
  await ensureMessagesReady(page)
}

async function withLeaseExtension(jobId: string, workerUid: string, fn: () => Promise<void>): Promise<void> {
  const EXT_MS = 60000
  const TICK_MS = 30000
  let timer: NodeJS.Timeout | null = null
  try {
    timer = setInterval(() => { extendMainJob(jobId, workerUid, EXT_MS).catch(() => {}) }, TICK_MS)
    await extendMainJob(jobId, workerUid, EXT_MS).catch(() => {})
    await fn()
  } finally {
    if (timer) clearInterval(timer)
  }
}

async function performMassMessageFlow(page: Page, payload: MassMessagePayload, logFile: string): Promise<void> {
  // 1) Open New Message modal
  await pauseBeforeImportantAction()
  const newMsgBtn = page.locator('div.stacked-icons.new-message-btn').first()
  await newMsgBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
  await smoothClick(newMsgBtn, { hoverBefore: true, delayAfter: true })
  
  const newMsgModal = page.locator('app-new-message-modal.active-modal').first()
  await newMsgModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
  await page.waitForTimeout(randomDelay(300, 500)) // Wait for modal animation
  try { await appendLog(logFile, { step: 'mass_modal_opened' }) } catch {}

  // 2) Switch to "New Mass Message" tab (2nd tab)
  await pauseBeforeImportantAction()
  const massTab = page.locator('app-new-message-modal.active-modal div.tab-nav-items > div:nth-child(2)').first()
  await smoothClick(massTab, { hoverBefore: true, delayAfter: true })
  const massModal = page.locator('app-new-message-modal.active-modal').first()
  const modalContent = massModal.locator('div.modal-content').first()
  await modalContent.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
  // Убедимся, что выбрана вкладка и секция смонтирована (без хрупкого nth-of-type)
  const selectedMassTab = page.locator('app-new-message-modal.active-modal div.tab-nav-items > div:nth-child(2).selected').first()
  const tabSelected = await selectedMassTab.isVisible().catch(() => false)
  if (!tabSelected) {
    try { 
      await pauseBetweenActions()
      await massTab.click({ force: true }) 
      await page.waitForTimeout(randomDelay(200, 400))
    } catch {}
    await selectedMassTab.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
  }
  // Ожидаем признаки готовности: либо настройки, либо наличие иконок плюс
  const massSettings = modalContent.locator('div.mass-message-settings').first()
  const plusAny = modalContent.locator('i.fa-circle-plus').first()
  await Promise.race([
    massSettings.waitFor({ state: 'attached', timeout: TIMEOUTS.massMessageModalTimeoutMs }).catch(() => {}),
    plusAny.waitFor({ state: 'attached', timeout: TIMEOUTS.massMessageModalTimeoutMs }).catch(() => {})
  ])
  try { await appendLog(logFile, { step: 'mass_tab_opened' }) } catch {}

  // 3) Include Followers (optional)
  if (payload.includeFollowers) {
    await pauseBeforeImportantAction()
    const followersCheckbox = modalContent.locator('div.mass-message-settings > div:nth-child(3) app-xd-checkbox > div.checkbox').first()
    try {
      await followersCheckbox.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
      await smoothClick(followersCheckbox, { hoverBefore: true, delayAfter: true })
      await page.waitForTimeout(randomDelay(200, 350)) // Wait for checkbox to register
      try { await appendLog(logFile, { step: 'include_followers_checked' }) } catch {}
    } catch {}
  }

  // 3.5) Exclude Offline Users (optional)
  if (payload.excludeOfflineUsers) {
    await pauseBeforeImportantAction()
    const offlineCheckbox = modalContent.locator('div.mass-message-settings > div:nth-child(5) app-xd-checkbox > div.checkbox').first()
    try {
      await offlineCheckbox.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
      await smoothClick(offlineCheckbox, { hoverBefore: true, delayAfter: true })
      await page.waitForTimeout(randomDelay(200, 350)) // Wait for checkbox to register
      try { await appendLog(logFile, { step: 'exclude_offline_users_checked' }) } catch {}
    } catch {}
  }

  // helpers to add list by opening modal and selecting by title text, с primary и fallback селекторами
  const addListByName = async (
    headerSel: string,
    primaryPlusSel: string,
    fallbackPlusSel: string,
    name: string,
    absolutePlusSel?: string
  ) => {
    if (!name || !name.trim()) return
    const trimmed = name.split(',')[0].trim()
    if (!trimmed) return
    // Pause before action
    await pauseBetweenActions()
    
    // Быстрый scroll к заголовку секции и краткий hover (улучшает отклик плюса)
    try {
      const header = modalContent.locator(headerSel).first()
      try { await header.scrollIntoViewIfNeeded({ timeout: 600 }) } catch {}
      await header.hover({ force: true, timeout: 300 }).catch(() => {})
    } catch {}
    
    // Клик по плюсу: retry для надежности при медленной загрузке UI
    let plusClicked = false
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const plus = modalContent.locator(primaryPlusSel).first()
        await plus.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
        
        // Smooth click with hover
        await smoothClick(plus, { hoverBefore: true, delayAfter: true, clickDelay: randomDelay(50, 100) })
        
        try { await appendLog(logFile, { step: 'plus_click', candidate: 'primary', method: 'smooth', attempt }) } catch {}
        plusClicked = true
        break
      } catch (e) {
        try { await appendLog(logFile, { warn: 'plus_click_retry', attempt, error: String((e as any)?.message || e) }) } catch {}
        if (attempt < 3) {
          await page.waitForTimeout(randomDelay(1400, 1800)) // Wait before retry
        }
      }
    }
    
    if (!plusClicked) {
      throw new Error('include_exclude_plus_not_clickable_after_retries')
    }

    // Убедимся, что нет перекрывающего back-drop
    await page.locator('div.xdModal.back-drop').waitFor({ state: 'hidden', timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})

    // Если по какой-то причине модалка не открылась, считаем это ошибкой
    const listModal = page.locator('app-list-select-modal.active-modal').first()
    await listModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    // Найти контейнер списка, учитывая возможные вариации разметки
    let listContainer = listModal.locator('div.modal-content.margin-top-3').first()
    let containerOk = await listContainer.count().then(c => c > 0).catch(() => false)
    if (!containerOk) {
      listContainer = listModal.locator('div.modal-content').first()
      containerOk = await listContainer.count().then(c => c > 0).catch(() => false)
    }
    if (!containerOk) {
      listContainer = listModal.locator('.modal-content').first()
      containerOk = await listContainer.count().then(c => c > 0).catch(() => false)
    }
    if (!containerOk) {
      listContainer = listModal.locator('*').first()
    }
    await listContainer.waitFor({ state: 'attached', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    // Подождать появления строк
    {
      const waitStart = Date.now()
      while (Date.now() - waitStart < 3000) {
        let probe = await listContainer.locator('div.flex-row.list.flex-align-center').count().catch(() => 0)
        if (probe === 0) probe = await listContainer.locator('app-list > div.flex-row.list.flex-align-center').count().catch(() => 0)
        if (probe === 0) probe = await listContainer.locator('app-list > div').count().catch(() => 0)
        if (probe > 0) break
        await page.waitForTimeout(120)
      }
    }
    // Единая стратегия: итеративный обход + клик по parentRow
    let picked = false
    const targetNorm = trimmed.toLowerCase().replace(/[_\s]+/g, ' ').trim()
    for (let cycle = 0; cycle < 20 && !picked; cycle++) {
      const rows = listContainer.locator('div.flex-row.list.flex-align-center')
      const count = await rows.count().catch(() => 0)
      for (let i = 0; i < count; i++) {
        const row = rows.nth(i)
        const titleEl = row.locator('div.bold').first()
        const raw = await titleEl.innerText().catch(() => '')
        const norm = (raw || '').toLowerCase().replace(/[_\s]+/g, ' ').trim()
        if (norm === targetNorm) {
          await pauseBeforeImportantAction()
          await row.scrollIntoViewIfNeeded().catch(() => {})
          await page.waitForTimeout(randomDelay(150, 250)) // Wait after scroll
          const parentRow = titleEl.locator('xpath=ancestor::div[contains(@class, "flex-row") and contains(@class, "list")][1]').first()
          try {
            await smoothClick(parentRow, { hoverBefore: true, delayAfter: true })
          } catch {
            // если parentRow недоступен, кликаем сам ряд
            await smoothClick(row, { hoverBefore: true, delayAfter: true })
          }
          const closed = await listModal.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).then(() => true).catch(() => false)
          if (closed) {
            picked = true
            try { await appendLog(logFile, { step: 'list_click_path', name: trimmed, path: 'parentRow' }) } catch {}
            try { await appendLog(logFile, { step: 'list_pick_method', name: trimmed, method: 'iterative' }) } catch {}
            break
          }
        }
      }
      if (picked) break
      try {
        await listContainer.evaluate((el: any) => { try { (el as HTMLElement).scrollTop += Math.max(100, (el as HTMLElement).clientHeight - 40) } catch {} })
      } catch {}
      await page.waitForTimeout(randomDelay(150, 250))
    }
    // Если не сработало — попробуем нажать кнопку подтверждения в модалке (Выбрать/Select/OK)
    if (!picked) {
      try {
        await pauseBetweenActions()
        const confirmBtn = listModal
          .locator('div.modal-footer .btn, div.modal-footer button')
          .filter({ hasText: /select|выбрать|ок|apply|done|готово/i })
          .first()
        const visible = await confirmBtn.isVisible().catch(() => false)
        if (visible) {
          try { 
            await smoothClick(confirmBtn, { hoverBefore: true, delayAfter: true }) 
          } catch { 
            try { 
              await confirmBtn.evaluate((el: any) => { try { (el as HTMLElement).click() } catch {} })
              await page.waitForTimeout(randomDelay(300, 500))
            } catch {} 
          }
          const closed = await listModal.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).then(() => true).catch(() => false)
          if (closed) { picked = true; try { await appendLog(logFile, { step: 'list_click_path', name: trimmed, path: 'confirm_button' }) } catch {} }
        }
      } catch {}
    }

    // close regardless; modal usually closes automatically on pick
    await listModal.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).catch(() => {})
    await modalContent.waitFor({ state: 'visible', timeout: TIMEOUTS.modalWindowTimeoutMs }).catch(() => {})
    try { await appendLog(logFile, { step: 'list_selected', name: trimmed, ok: picked }) } catch {}
  }

  // 4) Include Lists (optional)
  if (payload.includeLists && payload.includeLists.trim()) {
    await addListByName(
      'div.bold.margin-top-3:nth-of-type(1)',
      ':scope > div:nth-child(3) > i',
      ':scope > div.bold.margin-top-3:nth-of-type(1) i.fa-circle-plus',
      payload.includeLists,
      // Абсолютный путь, предоставленный пользователем (на случай сдвигов вёрстки)
      'body > app-root > div > div.modal-wrapper > app-new-message-modal > div > div.modal-content > div:nth-child(3) > i'
    )
  }

  // 5) Exclude Lists (optional)
  if (payload.excludeLists && payload.excludeLists.trim()) {
    await page.waitForTimeout(randomDelay(180, 280))
    await addListByName(
      'div.bold.margin-top-3:nth-of-type(2)',
      ':scope > div:nth-child(6) > i',
      ':scope > div.bold.margin-top-3:nth-of-type(2) i.fa-circle-plus',
      payload.excludeLists,
      'body > app-root > div > div.modal-wrapper > app-new-message-modal > div > div.modal-content > div:nth-child(6) > i'
    )
  }

  // 6) Next → wait 5s → back to messages
  await pauseBeforeImportantAction()
  const nextBtn = page.locator('div.message-content-footer > div > div.btn.outline-blue').first()
  // прокручиваем контейнер к низу, убираем подсказки наведением на контент и ждём исчезновения back-drop
  try { 
    await modalContent.evaluate(el => { 
      try { 
        (el as HTMLElement).scrollTo({ top: (el as HTMLElement).scrollHeight, behavior: 'smooth' }) 
      } catch {} 
    }) 
    await page.waitForTimeout(randomDelay(300, 500)) // Wait for smooth scroll
  } catch {}
  try { await modalContent.hover({ force: true }) } catch {}
  await page.locator('div.xdModal.back-drop').waitFor({ state: 'hidden', timeout: TIMEOUTS.uiElementTimeoutMs }).catch(() => {})
  
  try {
    await smoothClick(nextBtn, { hoverBefore: true, delayAfter: true })
  } catch {
    // JS-click в обход редких перекрытий
    try { await nextBtn.evaluate((el: any) => { try { (el as HTMLElement).click() } catch {} }) } catch {}
    await page.waitForTimeout(randomDelay(400, 700))
  }
  try { await appendLog(logFile, { step: 'mass_next_clicked' }) } catch {}
  await page.waitForTimeout(randomDelay(4800, 5700))

  // 6.1) Content flow (From Vault) BEFORE typing text
  if ((payload.album && payload.album.trim()) || (payload.fileNames && payload.fileNames.length > 0)) {
    await pauseBetweenActions()
    
    // Open content dropdown button
    const contentBtn = page.locator('body > app-root > div > div.modal-wrapper > app-new-message-modal > div > div.modal-content > div:nth-child(2) > app-group-message-input > div.input-footer > div.input-addon.transparent-dropdown.margin-right-text > div.dropdown-title.blue-1-hover-only > i').first()
    await contentBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    await smoothClick(contentBtn, { hoverBefore: true, delayAfter: true })
    try { await appendLog(logFile, { step: 'content_dropdown_open' }) } catch {}

    // Dropdown list container
    const ddList = page.locator('body > app-root > div > div.modal-wrapper > app-new-message-modal > div > div.modal-content > div:nth-child(2) > app-group-message-input > div.input-footer > div.input-addon.transparent-dropdown.margin-right-text.dropdown-open > div.dropdown-list.top.left').first()
    await ddList.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    await page.waitForTimeout(randomDelay(200, 350)) // Wait for dropdown animation

    await pauseBeforeImportantAction()
    
    // Click "From Vault" item (second item)
    const fromVaultItem = page.locator('body > app-root > div > div.modal-wrapper > app-new-message-modal > div > div.modal-content > div:nth-child(2) > app-group-message-input > div.input-footer > div.input-addon.transparent-dropdown.margin-right-text.dropdown-open > div.dropdown-list.top.left > div:nth-child(2)').first()
    await smoothClick(fromVaultItem, { hoverBefore: true, delayAfter: true })
    try { await appendLog(logFile, { step: 'from_vault_clicked' }) } catch {}

    // Wait for Media Vault picker modal
    const vaultModal = page.locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal').first()
    await vaultModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    await page.waitForTimeout(randomDelay(300, 500)) // Wait for vault modal animation

    if (payload.album && payload.album.trim()) {
      const albumName = payload.album.trim()
      // Containers inside vault
      const vaultAlbumsContainer = page.locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-content > app-media-vault > div > div.vault-albums.margin-top-1').first()
      await vaultAlbumsContainer.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })

      const albums = vaultAlbumsContainer.locator('div.vault-album')
      const count = await albums.count()
      let clicked = false
      for (let i = 0; i < count; i++) {
        const item = albums.nth(i)
        const title = item.locator('div.vault-album-footer.margin-top-text.margin-bottom-text.xd-drag-ignore > div.semi-bold').first()
        const text = await title.innerText().catch(() => '')
        if (text.trim() === albumName) {
          await pauseBeforeImportantAction()
          await item.scrollIntoViewIfNeeded().catch(() => {})
          await page.waitForTimeout(randomDelay(150, 250)) // Wait after scroll
          await smoothClick(item, { hoverBefore: true, delayAfter: true })
          clicked = true
          try { await appendLog(logFile, { step: 'vault_album_clicked', name: albumName }) } catch {}
          break
        }
      }

      // Wait albums grid to disappear (navigated into album)
      if (clicked) {
        await vaultAlbumsContainer.waitFor({ state: 'hidden', timeout: TIMEOUTS.massMessageModalTimeoutMs })
        await page.waitForTimeout(randomDelay(300, 500)) // Wait for album view to load
      }
    }

    // Select specific files by names in the opened album view
    if (payload.fileNames && payload.fileNames.length > 0) {
      const targets = new Set(payload.fileNames.map(x => String(x || '').trim()).filter(Boolean))
      const wrapper = page.locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-content > app-media-vault > div.vault-wrapper.margin-top-2').first()
      await wrapper.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })

      // Helper: scroll wrapper so a given row index becomes fully visible
      async function scrollRowIntoView(rowIdx: number): Promise<void> {
        // Use a single evaluate with row index to avoid passing handles
        await wrapper.evaluate((container: any, idx: number) => {
          try {
            const rows = container.querySelectorAll('> div > div.vault-row') as NodeListOf<HTMLElement>
            const row = rows[idx] as HTMLElement | undefined
            if (!row) return
            const top = row.offsetTop
            const bottom = top + row.offsetHeight
            const viewTop = (container as HTMLElement).scrollTop
            const viewBottom = viewTop + (container as HTMLElement).clientHeight
            if (top < viewTop) (container as HTMLElement).scrollTop = top
            else if (bottom > viewBottom) (container as HTMLElement).scrollTop = bottom - (container as HTMLElement).clientHeight
          } catch {}
        }, rowIdx)
      }

      // Iterate visible rows and scroll down until all targets are selected or we exceed a sane number of cycles
      for (let cycle = 0; cycle < 50 && targets.size > 0; cycle++) {
        const rows = wrapper.locator('> div > div.vault-row')
        const rowsCount = await rows.count().catch(() => 0)
        for (let r = 0; r < rowsCount && targets.size > 0; r++) {
          await scrollRowIntoView(r)
          const row = rows.nth(r)
          // Direct children are item containers
          const items = row.locator('> div')
          const itemsCount = await items.count().catch(() => 0)
          for (let i = 0; i < itemsCount && targets.size > 0; i++) {
            const item = items.nth(i)
            const nameEl = item.locator('div.image-filename.blue-1-hover-only.pointer').first()
            const nameText = await nameEl.innerText().catch(() => '')
            const key = String(nameText || '').trim()
            if (!key || !targets.has(key)) continue
            // Click selection control for this item
            await pauseBetweenActions()
            const selectBtn = item.locator('div.image-controls.image').first()
            await item.scrollIntoViewIfNeeded().catch(() => {})
            await page.waitForTimeout(randomDelay(80, 150)) // Wait after scroll
            await smoothClick(selectBtn, { hoverBefore: true, delayAfter: true, clickDelay: randomDelay(40, 80) })
            targets.delete(key)
          }
        }
        if (targets.size === 0) break
        // Scroll one viewport down to load next rows
        await wrapper.evaluate((el: any) => { try { (el as HTMLElement).scrollTop += Math.max(100, (el as HTMLElement).clientHeight - 80) } catch {} })
        await page.waitForTimeout(randomDelay(140, 220))
      }
      try { await appendLog(logFile, { step: 'vault_files_selected', remaining: Array.from(targets) }) } catch {}

      // Confirm selection: Add X Images
      await pauseBeforeImportantAction()
      const addImagesBtn = page.locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-footer.flex-col > div.btn.large.solid-blue').first()
      await addImagesBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
      await smoothClick(addImagesBtn, { hoverBefore: true, delayAfter: true })

      // Wait for Upload media modal
      const uploadModal = page.locator('body > app-root > div > div.modal-wrapper > app-account-media-upload').first()
      await uploadModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
      await page.waitForTimeout(randomDelay(300, 500)) // Wait for upload modal animation

      // Optional permissions preset (skip if empty string)
      if (payload.permissionsPreset && payload.permissionsPreset.trim()) {
        await pauseBetweenActions()
        const dd = page.locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-content > div.media-settings.flex-col.margin-bottom-2 > app-account-media-permission-flags-editor > div.flex-row.margin-bottom-3 > div.transparent-dropdown.margin-right-2').first()
        await dd.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
        await smoothClick(dd, { hoverBefore: true, delayAfter: true })
        
        const ddOpen = page.locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-content > div.media-settings.flex-col.margin-bottom-2 > app-account-media-permission-flags-editor > div.flex-row.margin-bottom-3 > div.transparent-dropdown.margin-right-2.dropdown-open > div.dropdown-list.bottom.left').first()
        await ddOpen.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
        
        // Iterate options and click the one matching preset name
        await pauseBetweenActions()
        const options = ddOpen.locator('> div')
        const count = await options.count().catch(() => 0)
        for (let i = 0; i < count; i++) {
          const row = options.nth(i)
          const nameEl = row.locator('div.flex-1').first()
          const txt = await nameEl.innerText().catch(() => '')
          if (txt.trim() === payload.permissionsPreset) {
            await smoothClick(row, { hoverBefore: true, delayAfter: true })
            break
          }
        }
      }

      // Click Upload button
      await pauseBeforeImportantAction()
      const uploadBtn = page.locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-footer.flex-col > div:nth-child(3) > div.btn.solid-blue.large').first()
      // Scroll to footer if necessary to ensure button is clickable
      try {
        const modalContent = uploadModal.locator('div.modal-content').first()
        await modalContent.evaluate(el => { try { (el as HTMLElement).scrollTop = (el as HTMLElement).scrollHeight } catch {} })
      } catch {}
      await uploadBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
      await smoothClick(uploadBtn, { hoverBefore: true, delayAfter: true })

      // Back to New Message modal; attachments are auto-added (no verification required)
      const backToNewMessage = page.locator('body > app-root > div > div.modal-wrapper > app-new-message-modal').first()
      await backToNewMessage.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    }
  }

  // 7) Type message and Send
  try {
    const modalRoot = page.locator('app-new-message-modal.active-modal').first()
    await modalRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    const modalContent = modalRoot.locator('div.modal-content').first()
    await modalContent.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })

    // Textarea inside mass message input
    const inputRoot = modalContent.locator('app-group-message-input').first()
    await inputRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    const textarea = inputRoot.locator('div.material-input textarea').first()
    await textarea.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })

    // Focus, clear and type the payload text in a human-like manner
    await pauseBeforeImportantAction()
    await smoothClick(textarea, { hoverBefore: true, delayAfter: true, clickDelay: randomDelay(40, 80) })
    await textarea.fill('')
    await page.waitForTimeout(randomDelay(150, 250)) // Wait after clear
    
    const messageText = String(payload.text || '').trim()
    if (!messageText) {
      // If no text provided, bail out gracefully to avoid sending empty message
      try { await appendLog(logFile, { warn: 'mass_message_text_empty' }) } catch {}
    } else {
      await typeHumanLike(page, 'app-new-message-modal.active-modal div.modal-content app-group-message-input div.material-input textarea', messageText)
      try { await appendLog(logFile, { step: 'mass_message_typed', len: messageText.length }) } catch {}

      // Pause before sending (longer for natural feeling)
      await pauseBeforeImportantAction()
      await page.waitForTimeout(randomDelay(400, 700))
      
      // Wait for Send to become enabled and click
      const sendEnabled = inputRoot.locator('div.input-footer app-button:not(.disabled)')
      const sendVisible = await sendEnabled.waitFor({ state: 'visible', timeout: TIMEOUTS.sendEnabledWaitMs }).then(() => true).catch(() => false)
      if (!sendVisible) {
        // Small nudge: blur and refocus to trigger validation if needed
        try { await textarea.blur() } catch {}
        await page.waitForTimeout(randomDelay(100, 200))
        try { await textarea.focus() } catch {}
        await page.waitForTimeout(randomDelay(100, 200))
      }
      const sendBtn = inputRoot.locator('div.input-footer app-button:not(.disabled)')
      await sendBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.sendEnabledWaitMs })
      await smoothClick(sendBtn, { hoverBefore: true, delayAfter: true })
      try { await appendLog(logFile, { step: 'mass_message_send_clicked' }) } catch {}

      // Close success modal: first try clicking on wrapper outside, then the header close icon
      let closed = await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).then(() => true).catch(() => false)
      if (!closed) {
        try {
          await pauseBetweenActions()
          const wrapper = page.locator('body > app-root > div > div.modal-wrapper').first()
          await wrapper.click({ position: { x: 5, y: 5 } })
          await page.waitForTimeout(randomDelay(300, 500))
        } catch {}
        closed = await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).then(() => true).catch(() => false)
      }
      if (!closed) {
        try {
          await pauseBetweenActions()
          const closeIcon = modalRoot.locator('div.modal-header div.actions i').first()
          await smoothClick(closeIcon, { hoverBefore: true, delayAfter: true })
        } catch {}
        closed = await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs }).then(() => true).catch(() => false)
      }
      if (!closed) {
        // As a last resort, small delay and continue
        await page.waitForTimeout(randomDelay(900, 1200))
      }
    }
  } catch (e: any) {
    // Log error and RE-THROW to stop worker
    try { await appendLog(logFile, { fatal: true, error: 'mass_message_send_failed', error_message: String(e?.message || e) }) } catch {}
    throw e // Re-throw to trigger FatalWorkerError in outer catch
  }
}

async function ensureChatReady(page: Page): Promise<void> {
  // Wait main container and composer are present
  await page.waitForLoadState(TIMEOUTS.waitNetworkIdle)
  await page.waitForSelector(selectors.chat.container, { timeout: TIMEOUTS.chatReadyMaxWaitMs })
  await page.waitForSelector(selectors.composer.textarea, { timeout: TIMEOUTS.chatReadyMaxWaitMs })
  // Send button presence is optional; don't fail hard
  await page.waitForSelector(selectors.composer.send, { timeout: TIMEOUTS.selectorWaitTimeoutMs }).catch(() => {})
  // Wait for messages to appear and stabilize a bit
  let prev = -1
  let stableRepeats = 0
  const probes = Math.max(1, Math.ceil(TIMEOUTS.chatFirstMessagesMaxWaitMs / 250))
  for (let i = 0; i < probes; i++) {
    const count = await page.$$eval(selectors.chat.messageCollection, (els: Element[]) => els.length).catch(() => 0)
    await page.waitForTimeout(randomDelay(180, 250))
    if (count > 0 && count === prev) {
      stableRepeats++
      if (stableRepeats >= 2) break
    } else {
      stableRepeats = 0
    }
    prev = count
  }
  // Small grace delay for late UI decorations
  await page.waitForTimeout(randomDelay(100, 160))
}

/**
 * Attach media from Vault within chat composer (non-modal chat input)
 * Replicates the mass-message flow selectors adapted to chat composer DOM.
 */
async function attachMediaFromVaultInChat(
  page: Page,
  logFile: string,
  opts: { album?: string; fileNames?: string[]; permissionsPreset?: string }
): Promise<void> {
  const album = String(opts?.album || '').trim()
  const files = Array.isArray(opts?.fileNames) ? opts!.fileNames.map(x => String(x || '').trim()).filter(Boolean) : []
  const preset = String(opts?.permissionsPreset || '').trim()

  // Open chat composer's content dropdown
  await pauseBetweenActions()
  const inputRoot = page.locator('app-group-message-input').first()
  await inputRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
  const contentBtn = inputRoot
    .locator('div.collapsable-actions div.input-addon.transparent-dropdown.margin-right-2 > div.dropdown-title.blue-1-hover-only')
    .first()
  await contentBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
  await smoothClick(contentBtn, { hoverBefore: true, delayAfter: true })
  try { await appendLog(logFile, { step: 'chat_content_dropdown_open' }) } catch {}

  // Dropdown list and From Vault item (2nd)
  const ddList = inputRoot
    .locator('div.input-addon.transparent-dropdown.margin-right-2.dropdown-open > div.dropdown-list.top.left')
    .first()
  await ddList.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
  await page.waitForTimeout(randomDelay(200, 350))
  const fromVaultItem = ddList.locator('> div:nth-child(2)').first()
  await smoothClick(fromVaultItem, { hoverBefore: true, delayAfter: true })
  try { await appendLog(logFile, { step: 'chat_from_vault_clicked' }) } catch {}

  // Vault modal (shared site-wide)
  const vaultModal = page.locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal').first()
  await vaultModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
  await page.waitForTimeout(randomDelay(300, 500))

  // Navigate to album
  if (album) {
    const albumsContainer = page
      .locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-content > app-media-vault > div > div.vault-albums.margin-top-1')
      .first()
    await albumsContainer.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    const albums = albumsContainer.locator('div.vault-album')
    const count = await albums.count().catch(() => 0)
    for (let i = 0; i < count; i++) {
      const item = albums.nth(i)
      const title = item.locator('div.vault-album-footer.margin-top-text.margin-bottom-text.xd-drag-ignore > div.semi-bold').first()
      const text = await title.innerText().catch(() => '')
      if (text.trim() === album) {
        await pauseBeforeImportantAction()
        await item.scrollIntoViewIfNeeded().catch(() => {})
        await page.waitForTimeout(randomDelay(150, 250))
        await smoothClick(item, { hoverBefore: true, delayAfter: true })
        try { await appendLog(logFile, { step: 'chat_vault_album_clicked', name: album }) } catch {}
        break
      }
    }
    // Wait grid to navigate into album
    await albumsContainer.waitFor({ state: 'hidden', timeout: TIMEOUTS.massMessageModalTimeoutMs }).catch(() => {})
    await page.waitForTimeout(randomDelay(300, 500))
  }

  // Select files
  if (files.length > 0) {
    const targets = new Set(files)
    const wrapper = page
      .locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-content > app-media-vault > div.vault-wrapper.margin-top-2')
      .first()
    await wrapper.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })

    async function scrollRowIntoView(rowIdx: number): Promise<void> {
      await wrapper.evaluate((container: any, idx: number) => {
        try {
          const rows = container.querySelectorAll('> div > div.vault-row') as NodeListOf<HTMLElement>
          const row = rows[idx] as HTMLElement | undefined
          if (!row) return
          const top = row.offsetTop
          const bottom = top + row.offsetHeight
          const viewTop = (container as HTMLElement).scrollTop
          const viewBottom = viewTop + (container as HTMLElement).clientHeight
          if (top < viewTop) (container as HTMLElement).scrollTop = top
          else if (bottom > viewBottom) (container as HTMLElement).scrollTop = bottom - (container as HTMLElement).clientHeight
        } catch {}
      }, rowIdx)
    }

    for (let cycle = 0; cycle < 50 && targets.size > 0; cycle++) {
      const rows = wrapper.locator('> div > div.vault-row')
      const rowsCount = await rows.count().catch(() => 0)
      for (let r = 0; r < rowsCount && targets.size > 0; r++) {
        await scrollRowIntoView(r)
        const row = rows.nth(r)
        const items = row.locator('> div')
        const itemsCount = await items.count().catch(() => 0)
        for (let i = 0; i < itemsCount && targets.size > 0; i++) {
          const item = items.nth(i)
          const nameEl = item.locator('div.image-filename.blue-1-hover-only.pointer').first()
          const nameText = await nameEl.innerText().catch(() => '')
          const key = String(nameText || '').trim()
          if (!key || !targets.has(key)) continue
          await pauseBetweenActions()
          const selectBtn = item.locator('div.image-controls.image').first()
          await item.scrollIntoViewIfNeeded().catch(() => {})
          await page.waitForTimeout(randomDelay(80, 150))
          await smoothClick(selectBtn, { hoverBefore: true, delayAfter: true, clickDelay: randomDelay(40, 80) })
          targets.delete(key)
        }
      }
      if (targets.size === 0) break
      await wrapper.evaluate((el: any) => { try { (el as HTMLElement).scrollTop += Math.max(100, (el as HTMLElement).clientHeight - 80) } catch {} })
      await page.waitForTimeout(randomDelay(140, 220))
    }
    try { await appendLog(logFile, { step: 'chat_vault_files_selected', remaining: Array.from(targets) }) } catch {}

    // Confirm selection → Upload modal
    await pauseBeforeImportantAction()
    const addImagesBtn = page
      .locator('body > app-root > div > div.modal-wrapper > app-media-vault-picker-modal > div > div.modal-footer.flex-col > div.btn.large.solid-blue')
      .first()
    await addImagesBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    await smoothClick(addImagesBtn, { hoverBefore: true, delayAfter: true })

    const uploadModal = page.locator('body > app-root > div > div.modal-wrapper > app-account-media-upload').first()
    await uploadModal.waitFor({ state: 'visible', timeout: TIMEOUTS.massMessageModalTimeoutMs })
    await page.waitForTimeout(randomDelay(300, 500))

    // Optional preset
    if (preset) {
      await pauseBetweenActions()
      const dd = page
        .locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-content > div.media-settings.flex-col.margin-bottom-2 > app-account-media-permission-flags-editor > div.flex-row.margin-bottom-3 > div.transparent-dropdown.margin-right-2')
        .first()
      await dd.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
      await smoothClick(dd, { hoverBefore: true, delayAfter: true })

      const ddOpen = page
        .locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-content > div.media-settings.flex-col.margin-bottom-2 > app-account-media-permission-flags-editor > div.flex-row.margin-bottom-3 > div.transparent-dropdown.margin-right-2.dropdown-open > div.dropdown-list.bottom.left')
        .first()
      await ddOpen.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
      await pauseBetweenActions()
      const options = ddOpen.locator('> div')
      const count = await options.count().catch(() => 0)
      for (let i = 0; i < count; i++) {
        const row = options.nth(i)
        const nameEl = row.locator('div.flex-1').first()
        const txt = await nameEl.innerText().catch(() => '')
        if (txt.trim() === preset) {
          await smoothClick(row, { hoverBefore: true, delayAfter: true })
          break
        }
      }
    }

    // Upload
    await pauseBeforeImportantAction()
    const uploadBtn = page
      .locator('body > app-root > div > div.modal-wrapper > app-account-media-upload > div > div.modal-footer.flex-col > div:nth-child(3) > div.btn.solid-blue.large')
      .first()
    try {
      const modalContent = uploadModal.locator('div.modal-content').first()
      await modalContent.evaluate(el => { try { (el as HTMLElement).scrollTop = (el as HTMLElement).scrollHeight } catch {} })
    } catch {}
    await uploadBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.selectorWaitTimeoutMs })
    await smoothClick(uploadBtn, { hoverBefore: true, delayAfter: true })

    // Back to chat view (modal closes)
    await vaultModal.waitFor({ state: 'detached', timeout: TIMEOUTS.massMessageModalTimeoutMs }).catch(() => {})
  }
}

async function performWarmupStarted(page: Page, logFile: string): Promise<void> {
  // Step 1: Open menu (three dots) within header, same scoping as block_user
  await pauseBeforeImportantAction()
  const headerRoot = page.locator(selectors.header.container).first()
  await headerRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  const moreBtn = headerRoot.locator('.more-dropdown .navigation-icon.custom-hover-effect').first()
  await smoothClick(moreBtn, { hoverBefore: true, delayAfter: true })
  try { await appendLog(logFile, { step: 'menu_icon_clicked' }) } catch {}

  // Step 2: Wait for dropdown to be open and list attached (scoped to header)
  const openSel = headerRoot.locator('.more-dropdown.dropdown-open').first()
  await openSel.waitFor({ state: 'visible', timeout: TIMEOUTS.dropdownMenuTimeoutMs })
  const dropdown = openSel.locator('div.dropdown-list').first()
  await dropdown.waitFor({ state: 'attached', timeout: TIMEOUTS.dropdownMenuTimeoutMs })
  // Ensure list is scrolled to top to keep stable indexing
  try { await dropdown.evaluate(el => { try { (el as HTMLElement).scrollTo(0, 0) } catch {} }) } catch {}
  await page.waitForTimeout(randomDelay(70, 120))
  try { await appendLog(logFile, { step: 'dropdown_list_ready' }) } catch {}

  // Step 3: Choose 5th item (dropdown uses div.dropdown-item)
  await pauseBetweenActions()
  const menuItems = dropdown.locator('div.dropdown-item')
  // Wait until at least 5 items are present/attached
  // Wait for stable count to avoid racing while list is mounting
  let lastCount = -1
  for (let i = 0; i < 20; i++) {
    const c = await menuItems.count().catch(() => 0)
    if (c >= 5 && c === lastCount) break
    lastCount = c
    await page.waitForTimeout(randomDelay(50, 80))
  }
  const countItems = await menuItems.count().catch(() => 0)
  if (countItems < 5) throw new Error('menu_items_less_than_5')
  try { await appendLog(logFile, { step: 'dropdown_items', count: countItems }) } catch {}
  
  // Select EXACT 5th child element: dropdown-list > div.dropdown-item:nth-child(5)
  const target = dropdown.locator(':scope > div.dropdown-item:nth-child(5)')
  await target.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  
  // Smooth click with retry fallbacks
  let clicked = false
  try { 
    await smoothClick(target, { hoverBefore: true, delayAfter: true })
    clicked = true 
  } catch {}
  
  if (!clicked) {
    try { await target.click({ force: true }); clicked = true } catch {}
  }
  if (!clicked) {
    const handle = await target.elementHandle().catch(() => null)
    if (!handle) throw new Error('fifth_item_handle_missing')
    const box = await handle.boundingBox()
    if (!box) throw new Error('fifth_item_bbox_missing')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(randomDelay(100, 200))
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForTimeout(randomDelay(300, 500))
    clicked = true
  }
  try { await appendLog(logFile, { step: 'fifth_item_clicked_exact_child' }) } catch {}

  // Step 4: Wait for "Select a List" modal
  const modalRoot = page.locator('body > app-root > div > div.modal-wrapper > app-list-add-account-modal > div').first()
  await modalRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.listSelectModalTimeoutMs })
  const modalContent = modalRoot.locator('.modal-content').first()
  await modalContent.waitFor({ state: 'visible', timeout: TIMEOUTS.modalWindowTimeoutMs })
  try { await appendLog(logFile, { step: 'modal_visible' }) } catch {}

  // Step 5: Wait for list to mount and populate, then find row with title "Active Chat" (warmup_started)
  const listRoot = modalRoot.locator('app-list').first()
  await listRoot.waitFor({ state: 'attached', timeout: TIMEOUTS.listSelectModalTimeoutMs }).catch(() => {})
  // Poll until rows appear and stabilize
  const rows = listRoot.locator('> div')
  let last = -1
  for (let i = 0; i < 40; i++) {
    const c = await rows.count().catch(() => 0)
    if (c > 0 && c === last) break
    last = c
    await page.waitForTimeout(randomDelay(90, 140))
  }
  const rowsCount = await rows.count().catch(() => 0)
  let targetContainer: import('playwright-core').Locator | null = null
  const titles: string[] = []
  for (let i = 0; i < rowsCount; i++) {
    const row = rows.nth(i)
    const titleEl = row.locator('div.flex-col.flex-1 > div.bold').first()
    const raw = await titleEl.innerText().catch(() => '')
    const norm = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ')
    titles.push(norm)
    if (norm === 'active chat') {
      targetContainer = row
      break
    }
  }
  try { await appendLog(logFile, { step: 'list_titles_scanned', count: rowsCount, titles }) } catch {}
  if (!targetContainer) throw new Error('warmup_started_container_not_found')
  try { await appendLog(logFile, { step: 'warmup_container_found' }) } catch {}

  // Step 6: Check checkbox state
  const icon = targetContainer.locator('div.margin-right-2.checkbox > i').first()
  await icon.waitFor({ state: 'attached', timeout: TIMEOUTS.uiElementTimeoutMs })
  const cls = await icon.getAttribute('class').then(v => v || '').catch(() => '')
  const isChecked = /fa-square-check/.test(cls)
  try { await appendLog(logFile, { step: 'checkbox_state', checked: isChecked, class: cls }) } catch {}

  // Step 7: Branch
  if (isChecked) {
    // Already selected, close modal
    const wrapper = page.locator('body > app-root > div > div.modal-wrapper').first()
    await wrapper.click({ position: { x: 5, y: 5 } }).catch(async () => { try { await page.keyboard.press('Escape') } catch {} })
    await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs })
    try { await appendLog(logFile, { step: 'modal_closed_already_checked' }) } catch {}
    return
  }

  // Step 8: Click the "Active Chat" (warmup_started) container to toggle
  await pauseBetweenActions()
  await smoothClick(targetContainer, { hoverBefore: true, delayAfter: true })
  
  const clsAfter = await icon.getAttribute('class').then(v => v || '').catch(() => '')
  if (!/fa-square-check/.test(clsAfter)) throw new Error('checkbox_not_toggled')
  try { await appendLog(logFile, { step: 'warmup_checkbox_toggled' }) } catch {}

  // Step 9: Click Save and wait modal disappear
  await pauseBeforeImportantAction()
  const saveBtn = page.locator('body > app-root > div > div.modal-wrapper > app-list-add-account-modal > div > div.modal-footer.margin-top-2 > div').first()
  await saveBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  await smoothClick(saveBtn, { hoverBefore: true, delayAfter: true })
  
  await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs })
  try { await appendLog(logFile, { step: 'modal_saved_and_closed' }) } catch {}
}

async function performDialogCompleted(page: Page, logFile: string): Promise<void> {
  // Step 1: Open menu (three dots) within header, same scoping as block_user
  await pauseBeforeImportantAction()
  const headerRoot = page.locator(selectors.header.container).first()
  await headerRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  const moreBtn = headerRoot.locator('.more-dropdown .navigation-icon.custom-hover-effect').first()
  await smoothClick(moreBtn, { hoverBefore: true, delayAfter: true })
  try { await appendLog(logFile, { step: 'menu_icon_clicked' }) } catch {}

  // Step 2: Wait for dropdown to be open and list attached (scoped to header)
  const openSel = headerRoot.locator('.more-dropdown.dropdown-open').first()
  await openSel.waitFor({ state: 'visible', timeout: TIMEOUTS.dropdownMenuTimeoutMs })
  const dropdown = openSel.locator('div.dropdown-list').first()
  await dropdown.waitFor({ state: 'attached', timeout: TIMEOUTS.dropdownMenuTimeoutMs })
  // Ensure list is scrolled to top to keep stable indexing
  try { await dropdown.evaluate(el => { try { (el as HTMLElement).scrollTo(0, 0) } catch {} }) } catch {}
  await page.waitForTimeout(randomDelay(70, 120))
  try { await appendLog(logFile, { step: 'dropdown_list_ready' }) } catch {}

  // Step 3: Choose EXACT 5th child of dropdown-list that is a div.dropdown-item
  await pauseBetweenActions()
  const target = dropdown.locator(':scope > div.dropdown-item:nth-child(5)')
  await target.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  
  // Smooth click with retry fallbacks
  let clicked = false
  try { 
    await smoothClick(target, { hoverBefore: true, delayAfter: true })
    clicked = true 
  } catch {}
  
  if (!clicked) {
    try { await target.click({ force: true }); clicked = true } catch {}
  }
  if (!clicked) {
    const handle = await target.elementHandle().catch(() => null)
    if (!handle) throw new Error('fifth_item_handle_missing')
    const box = await handle.boundingBox()
    if (!box) throw new Error('fifth_item_bbox_missing')
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForTimeout(randomDelay(100, 200))
    await page.mouse.down()
    await page.mouse.up()
    await page.waitForTimeout(randomDelay(300, 500))
    clicked = true
  }
  try { await appendLog(logFile, { step: 'fifth_item_clicked_exact_child' }) } catch {}

  // Step 4: Wait for "Select a List" modal
  const modalRoot = page.locator('body > app-root > div > div.modal-wrapper > app-list-add-account-modal > div').first()
  await modalRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.listSelectModalTimeoutMs })
  const modalContent = modalRoot.locator('.modal-content').first()
  await modalContent.waitFor({ state: 'visible', timeout: TIMEOUTS.modalWindowTimeoutMs })
  try { await appendLog(logFile, { step: 'modal_visible' }) } catch {}

  // Step 5: Find the row with title "Completed" across ALL app-list containers
  let targetContainer: import('playwright-core').Locator | null = null
  let targetListRoot: import('playwright-core').Locator | null = null
  const allLists = modalRoot.locator('app-list')
  const listsCount = await allLists.count().catch(() => 0)
  const scanLog: any = { lists: listsCount, titles: [] as string[] }
  for (let li = 0; li < listsCount && !targetContainer; li++) {
    const listRoot = allLists.nth(li)
    await listRoot.waitFor({ state: 'attached', timeout: TIMEOUTS.listSelectModalTimeoutMs }).catch(() => {})
    const rows = listRoot.locator('> div')
    // stabilize rows
    let last = -1
    for (let i = 0; i < 40; i++) {
      const c = await rows.count().catch(() => 0)
      if (c > 0 && c === last) break
      last = c
      await page.waitForTimeout(randomDelay(90, 140))
    }
    const rowsCount = await rows.count().catch(() => 0)
    for (let i = 0; i < rowsCount; i++) {
      const row = rows.nth(i)
      const titleEl = row.locator('div.flex-col.flex-1 > div.bold').first()
      const raw = await titleEl.innerText().catch(() => '')
      const norm = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ')
      scanLog.titles.push(norm)
      if (norm === 'completed') {
        targetContainer = row
        targetListRoot = listRoot
        break
      }
    }
  }
  try { await appendLog(logFile, { step: 'list_titles_scanned', ...scanLog }) } catch {}
  if (!targetContainer || !targetListRoot) throw new Error('dialog_completed_container_not_found')
  try { await appendLog(logFile, { step: 'dialog_container_found' }) } catch {}

  // Step 6: Check checkbox state
  const icon = targetContainer.locator('div.margin-right-2.checkbox > i').first()
  await icon.waitFor({ state: 'attached', timeout: TIMEOUTS.uiElementTimeoutMs })
  const cls = await icon.getAttribute('class').then(v => v || '').catch(() => '')
  const isChecked = /fa-square-check/.test(cls)
  try { await appendLog(logFile, { step: 'checkbox_state', checked: isChecked, class: cls }) } catch {}

  // Step 7: Branch
  if (isChecked) {
    // Already selected, close modal
    const wrapper = page.locator('body > app-root > div > div.modal-wrapper').first()
    await wrapper.click({ position: { x: 5, y: 5 } }).catch(async () => { try { await page.keyboard.press('Escape') } catch {} })
    await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs })
    try { await appendLog(logFile, { step: 'modal_closed_already_checked' }) } catch {}
    return
  }

  // Step 8: Toggle "Completed" robustly, even if another list is already checked
  await pauseBetweenActions()
  let toggled = false
  // Prefer clicking the checkbox icon directly with small retries
  for (let attempt = 1; attempt <= 3 && !toggled; attempt++) {
    try { await icon.scrollIntoViewIfNeeded({ timeout: 800 }) } catch {}
    try {
      await smoothClick(icon, { hoverBefore: true, delayAfter: true })
    } catch {
      // Fallback to clicking the whole row
      try { await smoothClick(targetContainer, { hoverBefore: true, delayAfter: true }) } catch {}
    }
    await page.waitForTimeout(randomDelay(120, 220))
    const clsAfterTry = await icon.getAttribute('class').then(v => v || '').catch(() => '')
    if (/fa-square-check/.test(clsAfterTry)) toggled = true
  }
  // If still not toggled and some other list is checked, uncheck it first then retry (within the same list)
  if (!toggled) {
    try {
      const completedIconHandle = await icon.elementHandle().catch(() => null)
      const anyCheckedIcons = targetListRoot!.locator('div.margin-right-2.checkbox > i.fa-square-check')
      const checkedCount = await anyCheckedIcons.count().catch(() => 0)
      let otherIcon: import('playwright-core').Locator | null = null
      for (let i = 0; i < checkedCount; i++) {
        const loc = anyCheckedIcons.nth(i)
        const h = await loc.elementHandle().catch(() => null)
        if (h && completedIconHandle && h !== completedIconHandle) { otherIcon = loc; break }
        if (!completedIconHandle) { otherIcon = loc; break }
      }
      const hasOther = !!otherIcon
      if (hasOther && otherIcon) {
        await pauseBetweenActions()
        try { await otherIcon.scrollIntoViewIfNeeded({ timeout: 800 }) } catch {}
        await smoothClick(otherIcon, { hoverBefore: true, delayAfter: true })
        await page.waitForTimeout(randomDelay(140, 260))
        // Retry clicking Completed icon after unchecking the other one
        for (let attempt = 1; attempt <= 2 && !toggled; attempt++) {
          try { await icon.scrollIntoViewIfNeeded({ timeout: 800 }) } catch {}
          try { await smoothClick(icon, { hoverBefore: true, delayAfter: true }) } catch {}
          await page.waitForTimeout(randomDelay(120, 220))
          const clsAfterTry2 = await icon.getAttribute('class').then(v => v || '').catch(() => '')
          if (/fa-square-check/.test(clsAfterTry2)) toggled = true
        }
      }
    } catch {}
  }
  if (!toggled) throw new Error('checkbox_not_toggled')
  try { await appendLog(logFile, { step: 'dialog_checkbox_toggled' }) } catch {}

  // Step 9: Click Save and wait modal disappear
  await pauseBeforeImportantAction()
  const saveBtn = page.locator('body > app-root > div > div.modal-wrapper > app-list-add-account-modal > div > div.modal-footer.margin-top-2 > div').first()
  await saveBtn.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs })
  await smoothClick(saveBtn, { hoverBefore: true, delayAfter: true })
  
  await modalRoot.waitFor({ state: 'detached', timeout: TIMEOUTS.modalCloseTimeoutMs })
  try { await appendLog(logFile, { step: 'modal_saved_and_closed' }) } catch {}
}

async function performBlockUser(page: Page, logFile: string): Promise<void> {
  // 1) Открываем меню (⋮) в хедере текущего диалога
  await pauseBeforeImportantAction()
  const headerRoot = page.locator(selectors.header.container).first();
  await headerRoot.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs });

  const moreBtn = headerRoot.locator('.more-dropdown .navigation-icon.custom-hover-effect').first();
  await smoothClick(moreBtn, { hoverBefore: true, delayAfter: true })

  const openSel = headerRoot.locator('.more-dropdown.dropdown-open').first();
  await openSel.waitFor({ state: 'visible', timeout: TIMEOUTS.dropdownMenuTimeoutMs });
  try { await appendLog(logFile, { step: 'dropdown_open' }) } catch {}

  // 2) Находим именно dropdown-list внутри этого дропдауна — ждём только attached
  const menu = openSel.locator('div.dropdown-list').first();
  await menu.waitFor({ state: 'attached', timeout: TIMEOUTS.dropdownMenuTimeoutMs });
  try { await appendLog(logFile, { step: 'dropdown_list_ready' }) } catch {}

  // 3) Скроллим список до конца, чтобы раскрылись нижние пункты
  try {
    await menu.evaluate((el) => { try { (el as HTMLElement).scrollTo(0, (el as HTMLElement).scrollHeight); } catch {} });
  } catch {}

  // 4) Берём 13-й пункт меню (app-button-new:nth-child(13)) и убеждаемся, что он с иконкой .fa-ban
  const blockButton = menu.locator('app-button-new:nth-child(13)').first();
  await blockButton.waitFor({ state: 'attached', timeout: TIMEOUTS.uiElementTimeoutMs });
  const hasBanIcon = await blockButton.locator('.fa-ban').count();
  if (!hasBanIcon) throw new Error('block_icon_not_found_at_index');

  // 5) Прокручиваем именно контейнер к выбранной кнопке, чтобы она оказалась в центре
  const blockHandle = await blockButton.elementHandle();
  if (!blockHandle) throw new Error('block_button_not_found');
  await menu.evaluate((container, target) => {
    if (!container || !target) return;
    const c = container as HTMLElement;
    const t = target as HTMLElement;
    c.scrollTop = t.offsetTop - c.clientHeight / 2;
  }, blockHandle);

  // 6) Дожидаемся видимости и кликаем по всей кнопке
  await pauseBetweenActions()
  await blockButton.waitFor({ state: 'visible', timeout: TIMEOUTS.uiElementTimeoutMs });
  await smoothClick(blockButton, { hoverBefore: true, delayAfter: true })
  try { await appendLog(logFile, { step: 'block_button_clicked' }) } catch {}

  // 6) Ждём подтверждающую модалку
  const confirmModal = page.locator('div.modal');
  await confirmModal.waitFor({ state: 'visible', timeout: TIMEOUTS.modalWindowTimeoutMs });
  try { await appendLog(logFile, { step: 'modal_visible', modal_seen: true }) } catch {}

  // 7) Кнопка "Yes" в футере модалки
  await pauseBeforeImportantAction()
  const yesBtn = confirmModal.locator('div.modal-footer.margin-top-1 > div.btn.solid-blue.large');
  await smoothClick(yesBtn, { hoverBefore: true, delayAfter: true })

  // 8) Ждём закрытия модалки
  await confirmModal.waitFor({ state: 'hidden', timeout: TIMEOUTS.modalCloseTimeoutMs });

  // 9) Убеждаемся, что меню закрылось
  await openSel.waitFor({ state: 'hidden', timeout: TIMEOUTS.modalCloseTimeoutMs }).catch(() => {});
}

async function smoothScrollBy(page: Page, deltaY: number, durationMs: number): Promise<void> {
  await page.$eval(
    selectors.chat.container,
    (el: any, opts: { dy: number; duration: number }) => new Promise<void>((resolve) => {
      try {
        const target = el as HTMLElement
        const startTop = target.scrollTop
        const maxTop = Math.max(0, target.scrollHeight - target.clientHeight)
        const endTop = Math.max(0, Math.min(maxTop, startTop + opts.dy))
        const start = performance.now()
        const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
        const step = (now: number) => {
          const p = Math.min(1, (now - start) / Math.max(1, opts.duration))
          target.scrollTop = startTop + (endTop - startTop) * easeOutCubic(p)
          if (p < 1) requestAnimationFrame(step)
          else resolve()
        }
        requestAnimationFrame(step)
      } catch {
        resolve()
      }
    }),
    { dy: deltaY, duration: durationMs }
  )
}

async function scrollToBottom(page: Page, durationMs: number = 260): Promise<void> {
  // Smoothly scroll to the true bottom with verification and small retries
  const MAX_TRIES = 3
  for (let i = 0; i < MAX_TRIES; i++) {
    await page.$eval(
      selectors.chat.container,
      (el: any, duration: number) => new Promise<void>((resolve) => {
        try {
          const target = el as HTMLElement
          const startTop = target.scrollTop
          const maxTop = Math.max(0, target.scrollHeight - target.clientHeight)
          const endTop = maxTop
          const start = performance.now()
          const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)
          const step = (now: number) => {
            const p = Math.min(1, (now - start) / Math.max(1, duration))
            target.scrollTop = startTop + (endTop - startTop) * easeOutCubic(p)
            if (p < 1) requestAnimationFrame(step)
            else resolve()
          }
          requestAnimationFrame(step)
        } catch {
          resolve()
        }
      }),
      durationMs
    )
    const atBottom = await page.$eval(
      selectors.chat.container,
      (el: any) => {
        try {
          const target = el as HTMLElement
          const diff = Math.abs((target.scrollHeight - target.clientHeight) - target.scrollTop)
          return diff <= 2
        } catch { return true }
      }
    ).catch(() => true)
    if (atBottom) return
    await page.waitForTimeout(randomDelay(70, 120))
  }
  // Fallback window scroll
  try { await page.evaluate(() => { try { window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }) } catch {} }) } catch {}
}

async function collectWindowMessages(page: Page): Promise<ChatMessage[]> {
  // Collect individual messages (not collections) to avoid losing multiple
  // bubbles under the same timestamp. Limit by total messages, not collections.
  const collections = await page.$$(selectors.chat.messageCollection)
  const result: ChatMessage[] = []
  const MAX_MESSAGES = 60
  // Look back through recent collections, but cap the scan window to avoid cost
  const start = Math.max(0, collections.length - 80)
  for (let i = start; i < collections.length; i++) {
    const c = collections[i]
    // Grab all bubbles, then filter out nested quoted bubbles in code.
    // На Fansly между коллекцией и пузырём часто есть обёртки, поэтому прямых детей нет.
    const messages = await c.$$('app-group-message')
    for (const m of messages) {
      // Skip nested bubbles that belong to a quoted preview inside another bubble
      const isNested = await m.evaluate((el: Element) => Boolean(el.parentElement?.closest('app-group-message')))
      if (isNested) continue
      // Determine author by bubble class; 'my-message' marks assistant's own bubbles.
      const isMine = await m.evaluate((el: Element) => (el as Element).classList.contains('my-message'))
      const author: 'user' | 'assistant' = isMine ? 'assistant' : 'user'
      // Capture text nodes that belong to THIS bubble only (exclude quoted/reply content)
      const parts = await m.$$eval('div.message-text', (els: Element[], self: Element) =>
        els
          .filter(el => el.closest('app-group-message') === self)
          .map(el => (el.textContent || '').toString().trim())
          .filter(Boolean)
      , await m.evaluateHandle(el => el))
      const text = parts.join('\n')
      // Attachments that belong to THIS bubble only (exclude quoted content)
      const attachments: { type: 'photo' | 'video' | 'gif' | 'audio' }[] = []
      const hasPhoto = await m.$$eval(selectors.chat.photo, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await m.evaluateHandle(el => el))
      const hasVideo = await m.$$eval(selectors.chat.video, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await m.evaluateHandle(el => el))
      const hasGif = await m.$$eval(selectors.chat.gif, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await m.evaluateHandle(el => el))
      const hasAudio = await m.$$eval(selectors.chat.audio, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await m.evaluateHandle(el => el))
      if (hasPhoto) attachments.push({ type: 'photo' })
      if (hasVideo) attachments.push({ type: 'video' })
      if (hasGif) attachments.push({ type: 'gif' })
      if (hasAudio) attachments.push({ type: 'audio' })

      // If this bubble contains a quoted/replied message, extract minimal context
      // Fansly renders a reply preview bubble inside the main bubble; we take only top-level of that quoted bubble
      let replyTo: undefined | { author: 'user' | 'assistant', text: string, attachments: { type: 'photo' | 'video' | 'gif' | 'audio' }[] }
      try {
        const quoted = await m.$(':scope app-group-message, .message-reply-wrapper app-group-message')
        if (quoted) {
          // Heuristic: my-message внутри превью реплая ненадёжен для автора, определим текст и попытаемся
          // сопоставить с уже собранными предыдущими сообщениями, иначе fallback на противоположную сторону.
          const qParts = await quoted.$$eval('div.message-text', (els: Element[], self: Element) =>
            els
              .filter(el => el.closest('app-group-message') === self)
              .map(el => (el.textContent || '').toString().trim())
              .filter(Boolean)
          , await quoted.evaluateHandle(el => el))
          const qText = qParts.join('\n')
          const qHasPhoto = await quoted.$$eval(selectors.chat.photo, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await quoted.evaluateHandle(el => el))
          const qHasVideo = await quoted.$$eval(selectors.chat.video, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await quoted.evaluateHandle(el => el))
          const qHasGif = await quoted.$$eval(selectors.chat.gif, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await quoted.evaluateHandle(el => el))
          const qHasAudio = await quoted.$$eval(selectors.chat.audio, (els: Element[], self: Element) => els.some(el => el.closest('app-group-message') === self), await quoted.evaluateHandle(el => el))
          const qAttachments: { type: 'photo' | 'video' | 'gif' | 'audio' }[] = []
          if (qHasPhoto) qAttachments.push({ type: 'photo' })
          if (qHasVideo) qAttachments.push({ type: 'video' })
          if (qHasGif) qAttachments.push({ type: 'gif' })
          if (qHasAudio) qAttachments.push({ type: 'audio' })
          // Try to resolve quoted author by matching to earlier collected messages (exact text and attachments signature)
          let qAuthor: 'user' | 'assistant' | null = null
          if (qText || qAttachments.length) {
            const sig = (arr: { type: 'photo' | 'video' | 'gif' | 'audio' }[]) => arr.map(a => a.type).sort().join(',')
            const qSig = sig(qAttachments)
            for (let ri = result.length - 1; ri >= 0; ri--) {
              const prev = result[ri]
              if ((prev.text || '') === qText && sig(prev.attachments || []) === qSig) { qAuthor = prev.author; break }
            }
          }
          if (!qAuthor) {
            const qIsMine = await quoted.evaluate((el: Element) => (el as Element).classList.contains('my-message'))
            qAuthor = qIsMine ? 'assistant' : 'user'
          }
          replyTo = { author: qAuthor, text: qText, attachments: qAttachments }
        }
      } catch {}

      result.push({ author, text, attachments, replyTo })
      // keep only the last MAX_MESSAGES items
      if (result.length > MAX_MESSAGES) {
        result.splice(0, result.length - MAX_MESSAGES)
      }
    }
  }
  return result
}

async function typeHumanLike(page: Page, textareaSelector: string, text: string): Promise<void> {
  // Strategy: Natural human-like typing with realistic pauses and speed variations
  const baseCps = 7 + Math.floor(Math.random() * 5) // ~7..11 chars/sec (more realistic, slower)
  const burstLen = 4 + Math.floor(Math.random() * 5) // 4..8 chars per burst (smaller bursts)

  const ta = page.locator(textareaSelector)
  await ta.focus()

  function delay(ms: number) { return new Promise(r => setTimeout(r, ms)) }
  function rand(min: number, max: number) { return min + Math.random() * (max - min) }
  const segmenter: any = (Intl as any)?.Segmenter ? new (Intl as any).Segmenter('en', { granularity: 'grapheme' }) : null
  const toGraphemes = (s: string): string[] => {
    try {
      if (segmenter) return Array.from(segmenter.segment(s), (x: any) => x.segment)
    } catch {}
    // Fallback: code points (handles surrogate pairs, not full ZWJ sequences)
    return Array.from(s)
  }

  // Initial pause - thinking before typing
  if (text.length > 15) {
    await delay(rand(300, 600)) // Longer initial pause
  } else {
    await delay(rand(150, 300))
  }

  // Split by words but keep whitespace to preserve flow
  const chunks: string[] = []
  const wordRe = /(\S+|\s+)/g
  for (const m of text.matchAll(wordRe)) { chunks.push(m[0]) }

  let totalTyped = 0
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]
    const isWhitespace = /^\s+$/.test(chunk)
    const isPunct = /[\.,;:!\?…]$/.test(chunk.trim())
    const isSentenceEnd = /[\.!\?]$/.test(chunk.trim())
    const isComma = /[,;]$/.test(chunk.trim())
    const isLongWord = chunk.trim().length > 8

    // Per-chunk base with a smooth wave so speed changes gradually
    const cpsWave = 1 + 0.15 * Math.sin((totalTyped + i) / 12) // More variance
    const cps = baseCps * cpsWave * rand(0.85, 1.18) // Wider range
    const perCharMs = Math.max(15, 1000 / cps) // Minimum 15ms per char (slower)

    // Type chunk in small sub-bursts with realistic jitter
    const graphemes = toGraphemes(chunk)
    for (let p = 0; p < graphemes.length; ) {
      const subLenG = Math.max(1, Math.min(burstLen, graphemes.length - p))
      const part = graphemes.slice(p, p + subLenG).join('')
      const wave = 1 + 0.12 * Math.sin((totalTyped + p) / 8) // More wave effect
      const charDelay = Math.max(15, Math.round(perCharMs * wave * rand(0.8, 1.25))) // Wider variance
      await ta.type(part, { delay: charDelay })
      p += subLenG
      totalTyped += subLenG

      // Pauses between bursts - more natural
      if (!isWhitespace) {
        await delay(rand(20, 50)) // Increased from 12-28
      }

      // Random "thinking pauses" every 18-30 characters
      if (totalTyped > 0 && totalTyped % (18 + Math.floor(Math.random() * 13)) === 0) {
        await delay(rand(200, 450)) // Longer pauses (was 110-190)
      }
      
      // Very rare long pause (user distracted/thinking)
      if (Math.random() < 0.08 && totalTyped > 10) { // 8% chance
        await delay(rand(400, 800))
      }
    }

    // Pauses influenced by punctuation and sentence structure
    if (isSentenceEnd) {
      await delay(rand(250, 450)) // Longer pause after sentence (was 120-200)
    } else if (isComma) {
      await delay(rand(150, 280)) // Pause after comma
    } else if (isPunct) {
      await delay(rand(100, 200)) // Increased from 70-120
    } else if (isWhitespace) {
      await delay(rand(30, 80)) // Increased from 20-50
    } else if (isLongWord) {
      await delay(rand(40, 80)) // Pause after long words
    } else {
      await delay(rand(25, 60)) // Increased from 16-36
    }
    
    // Occasional mid-message pause (rethinking/editing)
    if (i > 0 && i < chunks.length - 1 && Math.random() < 0.12) { // 12% chance
      await delay(rand(300, 600))
    }
  }
}

// startAntyProfile moved to browser.ts

async function loadEnv(): Promise<Record<string, string>> {
  const envPath = path.join(process.cwd(), '.env')
  await fs.ensureFile(envPath)
  const content = await fs.readFile(envPath, 'utf8')
  const out: Record<string, string> = {}
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue
    const i = line.indexOf('=')
    if (i === -1) continue
    const k = line.slice(0, i).trim()
    let v = line.slice(i + 1).trim()
    // Support quoted values: KEY="value with spaces"
    if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) v = v.slice(1, -1)
    if (k.startsWith('PROFILE_ID__')) v = v.replace(/[^A-Za-z0-9_-]/g, '')
    out[k] = v
  }
  return out
}

run().catch(err => {
  const msg = String((err as any)?.message || err)
  console.error(err)
  if (msg === 'ANTY_UNAVAILABLE') process.exit(3)
  if (msg === 'ANTY_PROFILE_ALREADY_RUNNING') process.exit(4)
  process.exit(1)
})

// Basic process-level error handlers to ensure we log before exit
process.on('uncaughtException', (err: any) => {
  try {
    const logFile = process.env.WORKER_LOG_FILE || path.join(process.cwd(), 'logs', `worker-${process.argv[2] || 'unknown'}.log`)
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ` + JSON.stringify({ fatal: true, type: 'uncaughtException', error: String(err?.stack || err) }) + '\n')
  } catch {}
  console.error('[worker] uncaughtException', err)
})
process.on('unhandledRejection', (reason: any) => {
  try {
    const logFile = process.env.WORKER_LOG_FILE || path.join(process.cwd(), 'logs', `worker-${process.argv[2] || 'unknown'}.log`)
    fs.appendFileSync(logFile, `[${new Date().toISOString()}] ` + JSON.stringify({ fatal: false, type: 'unhandledRejection', reason: String((reason as any)?.stack || reason) }) + '\n')
  } catch {}
  console.error('[worker] unhandledRejection', reason)
})


