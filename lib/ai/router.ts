import type { ModelId, RoutingMode, AIProvider } from './types'
import { OllamaAdapter } from './ollama-adapter'
import { DeepSeekAdapter } from './deepseek-adapter'

export function createAdapter(modelId: ModelId): AIProvider {
  if (modelId === 'ollama-qwen3') return new OllamaAdapter('qwen3:4b')
  return new DeepSeekAdapter(modelId)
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
