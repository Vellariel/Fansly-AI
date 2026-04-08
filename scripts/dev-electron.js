// Wait for Vite dev server and built main/preload, then start Electron with proper env
const waitOn = require('wait-on')
const { spawn } = require('child_process')
const path = require('path')

async function main() {
  const resources = [
    'file:' + path.resolve('dist', 'main', 'main.js'),
    'file:' + path.resolve('dist', 'main', 'preload.js')
  ]
  console.log('[dev-electron] waiting for:', resources)
  try {
    await waitOn({ resources, timeout: 120000, interval: 100, log: true })
  } catch (err) {
    console.error('[dev-electron] wait-on failed or timed out (120s). Ensure tsup is watching and building main/preload.')
    console.error(String((err && err.message) || err || ''))
    process.exit(1)
  }
  const env = { ...process.env, VITE_DEV_SERVER_URL: 'http://127.0.0.1:5173' }
  // Resolve electron binary from local node_modules
  let electronBin
  try { electronBin = require('electron') } catch { electronBin = null }
  const cmd = electronBin && typeof electronBin === 'string' ? electronBin : 'electron'
  console.log('[dev-electron] starting electron:', cmd)
  const child = spawn(cmd, ['.'], { stdio: 'inherit', env, shell: false })
  child.on('error', (err) => {
    console.error('[dev-electron] electron failed to start:', String((err && err.message) || err || ''))
    process.exit(1)
  })
  const stop = () => {
    try { child.kill() } catch {}
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
  child.on('exit', code => process.exit(code || 0))
}

main().catch(err => { console.error(err); process.exit(1) })


