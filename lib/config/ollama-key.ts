import { randomUUID } from 'crypto'

// Generated once per server process — resets on server restart.
// Travels to the browser only as an HttpOnly SameSite=Strict cookie issued by
// GET /api/config, so it is never readable by client-side JavaScript.
const OLLAMA_INTERNAL_KEY: string = randomUUID()

export function getOllamaKey(): string {
  return OLLAMA_INTERNAL_KEY
}

export function validateOllamaKey(key: string | null | undefined): boolean {
  return typeof key === 'string' && key === OLLAMA_INTERNAL_KEY
}
