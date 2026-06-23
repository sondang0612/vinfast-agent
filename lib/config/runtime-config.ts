export interface RuntimeConfig {
  ollamaBaseUrl: string
  deepseekBaseUrl: string
  deepseekApiKey: string
}

/**
 * Priority for each field: cookie → environment variable → hardcoded default.
 *
 *   ollamaBaseUrl  = ollama_api_url  ?? OLLAMA_BASE_URL
 *   deepseekBaseUrl = deepseek_api_url ?? DEEPSEEK_BASE_URL
 *   deepseekApiKey  = deepseek_api_key ?? DEEPSEEK_API_KEY
 *
 * The deepseekApiKey from env is a server-side secret — GET /api/config never
 * returns it, so the browser only ever sees a value the user explicitly stored.
 */
export function resolveRuntimeConfig(cookieValues: {
  ollamaApiUrl?: string
  deepseekApiUrl?: string
  deepseekApiKey?: string
}): RuntimeConfig {
  const { ollamaApiUrl, deepseekApiUrl, deepseekApiKey } = cookieValues
  return {
    ollamaBaseUrl:
      ollamaApiUrl?.trim() || process.env.OLLAMA_BASE_URL || 'http://13.229.239.190:11434',
    deepseekBaseUrl:
      deepseekApiUrl?.trim() || process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    deepseekApiKey:
      deepseekApiKey?.trim() || process.env.DEEPSEEK_API_KEY || '',
  }
}
