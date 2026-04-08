export function getEnv() {
  const PORT = process.env.PORT ? Number(process.env.PORT) : 3000
  const PEPPER = process.env.PEPPER || ''
  const DATABASE_URL = process.env.DATABASE_URL || ''
  const BODY_LIMIT = process.env.BODY_LIMIT ? Number(process.env.BODY_LIMIT) : 1024 * 1024 // 1MB
  const TRUST_PROXY = process.env.TRUST_PROXY ? process.env.TRUST_PROXY === '1' : true
  if (!PEPPER || !DATABASE_URL) {
    throw new Error('Missing required envs: PEPPER and DATABASE_URL')
  }
  return { PORT, PEPPER, DATABASE_URL, BODY_LIMIT, TRUST_PROXY }
}


