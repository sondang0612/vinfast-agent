import type { ModelId, RoutingMode, AIProvider } from './types'
import type { RuntimeConfig } from '@/lib/config/runtime-config'
import { OllamaAdapter } from './ollama-adapter'
import { DeepSeekAdapter } from './deepseek-adapter'

export function createAdapter(modelId: ModelId, config: RuntimeConfig): AIProvider {
  if (modelId === 'ollama-qwen3') {
    return new OllamaAdapter('qwen3:4b', { baseUrl: config.ollamaBaseUrl })
  }
  return new DeepSeekAdapter(modelId, {
    apiKey: config.deepseekApiKey,
    baseUrl: config.deepseekBaseUrl,
  })
}

/**
 * Resolve the final model to use given routing mode and budget state.
 *   local  → always Ollama
 *   cloud  → use the selected DeepSeek model
 *   budget locked → always Ollama regardless of mode
 */
export function resolveModel(
  routingMode: RoutingMode,
  selectedModel: ModelId,
  budgetLocked: boolean,
): ModelId {
  if (budgetLocked || routingMode === 'local') return 'ollama-qwen3'
  return selectedModel
}
