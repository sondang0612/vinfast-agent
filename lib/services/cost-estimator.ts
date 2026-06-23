import { MODEL_CONFIGS, type ModelId } from '@/lib/ai/types'

export interface CostEstimate {
  inputCost: number
  outputCost: number
  totalCost: number
}

export function estimateCost(
  modelId: ModelId,
  inputTokens: number,
  outputTokens: number,
): CostEstimate {
  const config = MODEL_CONFIGS[modelId]
  if (!config) return { inputCost: 0, outputCost: 0, totalCost: 0 }

  const inputCost = (inputTokens / 1000) * config.costPer1kInputTokens
  const outputCost = (outputTokens / 1000) * config.costPer1kOutputTokens
  return { inputCost, outputCost, totalCost: inputCost + outputCost }
}

/** Rough token estimate: ~4 chars per token */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}
