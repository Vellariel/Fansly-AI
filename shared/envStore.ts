import fs from 'fs-extra'
import path from 'path'

let cachedEnv: Record<string, string> | null = null
const envPath = path.join(process.cwd(), '.env')

export async function ensureEnvLoaded(): Promise<void> {
  if (cachedEnv) return
  const exists = await fs.pathExists(envPath)
  if (!exists) {
    await fs.writeFile(envPath, '', 'utf8')
  }
  let content = ''
  try { content = await fs.readFile(envPath, 'utf8') } catch { content = '' }
  try { cachedEnv = parseEnv(content) } catch { cachedEnv = {} }
}

export async function readEnvValue(key: string): Promise<string | null> {
  await ensureEnvLoaded()
  return (cachedEnv && key in cachedEnv) ? cachedEnv[key] : null
}

export async function upsertEnvValue(key: string, value: string): Promise<void> {
  await ensureEnvLoaded()
  // Sanitize profile ID keys at write time
  if (key.startsWith('PROFILE_ID__')) value = String(value || '').replace(/[^A-Za-z0-9_-]/g, '')
  cachedEnv![key] = value
  await persistEnv()
}

export async function deleteEnvKey(key: string): Promise<void> {
  await ensureEnvLoaded()
  if (cachedEnv && key in cachedEnv) {
    delete cachedEnv[key]
    await persistEnv()
  }
}

function parseEnv(content: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.trim().startsWith('#')) continue
    const eqIndex = line.indexOf('=')
    if (eqIndex === -1) continue
    const k = line.slice(0, eqIndex).trim()
    let v = line.slice(eqIndex + 1).trim()
    // Support quoted values and escaped quotes
    if (v.startsWith('"') && v.endsWith('"') && v.length >= 2) {
      v = v.slice(1, -1).replace(/\\"/g, '"')
    }
    if (k) result[k] = v
  }
  return result
}

async function persistEnv(): Promise<void> {
  const lines: string[] = []
  const entries = Object.entries(cachedEnv || {})
  for (const [k, v] of entries) {
    lines.push(`${k}=${v}`)
  }
  const content = lines.join(osEol())
  const tmpPath = envPath + '.tmp'
  await fs.writeFile(tmpPath, content, 'utf8')
  await fs.move(tmpPath, envPath, { overwrite: true })
}

function osEol(): string { return process.platform === 'win32' ? '\r\n' : '\n' }


