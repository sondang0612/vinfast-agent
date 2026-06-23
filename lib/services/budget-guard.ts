import { getDailyCost } from './usage-tracker'
import type { ModelId } from '@/lib/ai/types'

// In-memory budget config — persist to DB in production
let budgetLimit = 5.0 // USD per day, default $5

export function getBudgetLimit(): number {
  return budgetLimit
}

export function setBudgetLimit(limit: number): void {
  budgetLimit = Math.max(0, limit)
}

export function getBudgetStatus(): {
  limit: number
  used: number
  remaining: number
  isExceeded: boolean
  percentUsed: number
} {
  const used = getDailyCost()
  const remaining = Math.max(0, budgetLimit - used)
  const isExceeded = used >= budgetLimit
  const percentUsed = budgetLimit > 0 ? Math.min(100, (used / budgetLimit) * 100) : 0
  return { limit: budgetLimit, used, remaining, isExceeded, percentUsed }
}

/**
 * Budget guard middleware — returns the model to use.
 * If budget exceeded, always returns Ollama regardless of requested model.
 */
export function guardModel(requestedModel: ModelId): {
  model: ModelId
  wasOverridden: boolean
  reason?: string
} {
  const { isExceeded } = getBudgetStatus()

  if (isExceeded && requestedModel !== 'ollama-qwen3') {
    return {
      model: 'ollama-qwen3',
      wasOverridden: true,
      reason: 'Daily budget exceeded — switched to free local model',
    }
  }

  return { model: requestedModel, wasOverridden: false }
}
