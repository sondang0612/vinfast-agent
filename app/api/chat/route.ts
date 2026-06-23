import type { NextRequest } from 'next/server'
import { cookies } from 'next/headers'
import type { ModelId, Message, RoutingMode } from '@/lib/ai/types'
import { VINFAST_SYSTEM_PROMPT } from '@/lib/ai/types'
import { createAdapter, resolveModel } from '@/lib/ai/router'
import { guardModel } from '@/lib/services/budget-guard'
import { trackUsage } from '@/lib/services/usage-tracker'
import { resolveRuntimeConfig } from '@/lib/config/runtime-config'
import { validateOllamaKey } from '@/lib/config/ollama-key'

export const dynamic = 'force-dynamic'

interface ChatRequest {
  messages: Message[]
  model: ModelId
  routingMode: RoutingMode
  userId?: string
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as ChatRequest
  const { messages, routingMode, userId = 'anonymous' } = body

  // Resolve model from routing mode (local → Ollama, cloud → DeepSeek)
  const requestedModel = resolveModel(routingMode, body.model, false)

  // Budget guard — overrides to Ollama if daily limit is exceeded
  const { model, wasOverridden, reason } = guardModel(requestedModel)

  // Read cookies once — used for both security check and config resolution
  const cookieStore = await cookies()

  // Validate Ollama session key to ensure requests originate from this app.
  // The key is issued as an HttpOnly cookie by GET /api/config on app load.
  if (model === 'ollama-qwen3') {
    const ollamaKey = cookieStore.get('ollama_key')?.value
    if (!validateOllamaKey(ollamaKey)) {
      return Response.json({ message: 'Invalid Ollama Key' }, { status: 401 })
    }
  }

  // Resolve runtime config: cookie overrides take priority over env defaults
  const config = resolveRuntimeConfig({
    ollamaApiUrl: cookieStore.get('ollama_api_url')?.value,
    deepseekApiUrl: cookieStore.get('deepseek_api_url')?.value,
    deepseekApiKey: cookieStore.get('deepseek_api_key')?.value,
  })

  const adapter = createAdapter(model, config)
  const encoder = new TextEncoder()
  const startTime = Date.now()

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`))
      }

      // Immediately send the resolved model so client knows what's being used
      send({ type: 'meta', model, wasOverridden, reason })

      let inputTokens = 0
      let outputTokens = 0

      try {
        for await (const chunk of adapter.stream({
          messages,
          model,
          systemPrompt: VINFAST_SYSTEM_PROMPT,
        }, req.signal)) {
          if (chunk.done) {
            inputTokens = chunk.inputTokens ?? inputTokens
            outputTokens = chunk.outputTokens ?? outputTokens
            break
          }
          // Route thinking tokens and normal tokens as distinct SSE event types
          if (chunk.isThinking) {
            send({ type: 'thinking', content: chunk.content })
          } else {
            send({ type: 'token', content: chunk.content })
          }
        }
      } catch (err) {
        // req.signal.aborted is the canonical check; also cover undici's
        // 'ResponseAborted' which differs from the spec's 'AbortError' name
        const errName = (err as Error)?.name
        const isAbort =
          req.signal.aborted ||
          errName === 'AbortError' ||
          errName === 'ResponseAborted'
        if (isAbort) {
          try { controller.close() } catch { /* already closed */ }
          return
        }
        const msg = err instanceof Error ? err.message : 'Unknown error'
        try {
          send({ type: 'error', error: msg })
          controller.close()
        } catch { /* stream already closed */ }
        return
      }

      const latencyMs = Date.now() - startTime

      // Track usage server-side
      const usage = trackUsage({
        model,
        inputTokens,
        outputTokens,
        timestamp: Date.now(),
        latencyMs,
        userId,
      })

      send({
        type: 'done',
        usage: {
          id: usage.id,
          model: usage.model,
          provider: usage.provider,
          inputTokens: usage.inputTokens,
          outputTokens: usage.outputTokens,
          costEstimate: usage.costEstimate,
          timestamp: usage.timestamp,
          latencyMs: usage.latencyMs,
        },
      })

      controller.close()
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  })
}
