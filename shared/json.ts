export function safeJson<T = unknown>(text: string, fallback: T = {} as T): T {
  try {
    return JSON.parse(text) as T
  } catch {
    return fallback
  }
}


