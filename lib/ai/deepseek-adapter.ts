import type { AIProvider, GenerateOptions, StreamChunk, Message } from './types'

function toMessages(
  messages: Message[],
  systemPrompt?: string,
): Array<{ role: string; content: string }> {
  const result: Array<{ role: string; content: string }> = []
  if (systemPrompt) result.push({ role: 'system', content: systemPrompt })
  for (const m of messages) {
    if (m.role !== 'system') result.push({ role: m.role, content: m.content })
  }
  return result
}

export class DeepSeekAdapter implements AIProvider {
  private model: string
  private apiKey: string
  private baseUrl: string

  constructor(modelId: string, config?: { apiKey?: string; baseUrl?: string }) {
    this.model = modelId
    this.apiKey =
      config?.apiKey?.trim() || process.env.DEEPSEEK_API_KEY || ''
    this.baseUrl =
      config?.baseUrl?.trim() ||
      process.env.DEEPSEEK_BASE_URL ||
      'https://api.deepseek.com'
  }

  async generate(options: GenerateOptions): Promise<string> {
    if (!this.apiKey) throw new Error('DEEPSEEK_API_KEY is not set')
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: toMessages(options.messages, options.systemPrompt),
        max_tokens: options.maxTokens ?? 2048,
        temperature: options.temperature ?? 0.7,
        stream: false,
      }),
    })
    if (!res.ok) {
      const err = await res.text()
      throw new Error(`DeepSeek error ${res.status}: ${err}`)
    }
    const data = await res.json()
    return data.choices[0].message.content as string
  }

  async *stream(options: GenerateOptions): AsyncGenerator<StreamChunk> {
    if (!this.apiKey) throw new Error('DEEPSEEK_API_KEY is not set')
    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages: toMessages(options.messages, options.systemPrompt),
        max_tokens: options.maxTokens ?? 2048,
        temperature: options.temperature ?? 0.7,
        stream: true,
        stream_options: { include_usage: true },
      }),
    })
    if (!res.ok) {
      const err = await res.text()
      throw new Error(`DeepSeek error ${res.status}: ${err}`)
    }
    if (!res.body) throw new Error('No response body from DeepSeek')

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let inputTokens = 0
    let outputTokens = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue
        const payload = line.slice(6).trim()
        if (payload === '[DONE]') {
          yield { content: '', done: true, inputTokens, outputTokens }
          return
        }
        try {
          const chunk = JSON.parse(payload)
          if (chunk.usage) {
            inputTokens = chunk.usage.prompt_tokens ?? 0
            outputTokens = chunk.usage.completion_tokens ?? 0
          }
          const delta = chunk.choices?.[0]?.delta
          if (!delta) continue

          // deepseek-reasoner emits reasoning_content for thinking tokens (same
          // pattern as Qwen3 thinking field) — map to isThinking so the UI
          // renders the collapsible reasoning section.
          if (delta.reasoning_content && delta.reasoning_content.length > 0) {
            yield { content: delta.reasoning_content, isThinking: true, done: false }
          } else if (delta.content && delta.content.length > 0) {
            yield { content: delta.content, done: false }
          }
        } catch {
          // Skip malformed SSE lines
        }
      }
    }

    yield { content: '', done: true, inputTokens, outputTokens }
  }
}
