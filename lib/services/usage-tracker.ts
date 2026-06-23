import type { ModelId, ProviderType } from '@/lib/ai/types'
import { MODEL_CONFIGS } from '@/lib/ai/types'
import { estimateCost } from './cost-estimator'

export interface UsageRecord {
  id: string
  model: ModelId
  provider: ProviderType
  inputTokens: number
  outputTokens: number
  costEstimate: number
  timestamp: number
  latencyMs: number
  userId: string
}

// In-memory store — swap for Redis/DB in production
const records: UsageRecord[] = []

function todayStart(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

export function trackUsage(
  record: Omit<UsageRecord, 'id' | 'costEstimate' | 'provider'>,
): UsageRecord {
  const config = MODEL_CONFIGS[record.model]
  const { totalCost } = estimateCost(
    record.model,
    record.inputTokens,
    record.outputTokens,
  )
  const full: UsageRecord = {
    ...record,
    id: crypto.randomUUID(),
    provider: config?.provider ?? 'ollama',
    costEstimate: totalCost,
  }
  records.push(full)
  return full
}

export function getDailyRecords(date?: Date): UsageRecord[] {
  const start = date ? (() => { const d = new Date(date); d.setHours(0,0,0,0); return d.getTime() })() : todayStart()
  const end = start + 86_400_000
  return records.filter((r) => r.timestamp >= start && r.timestamp < end)
}

export function getDailyCost(date?: Date): number {
  return getDailyRecords(date).reduce((sum, r) => sum + r.costEstimate, 0)
}

export function getAllRecords(): UsageRecord[] {
  return [...records]
}

export function getModelBreakdown(): Array<{
  model: ModelId
  requests: number
  cost: number
  tokens: number
}> {
  const daily = getDailyRecords()
  const map = new Map<ModelId, { requests: number; cost: number; tokens: number }>()

  for (const r of daily) {
    const existing = map.get(r.model) ?? { requests: 0, cost: 0, tokens: 0 }
    map.set(r.model, {
      requests: existing.requests + 1,
      cost: existing.cost + r.costEstimate,
      tokens: existing.tokens + r.inputTokens + r.outputTokens,
    })
  }

  return Array.from(map.entries()).map(([model, stats]) => ({
    model,
    ...stats,
  }))
}

export function getHourlyStats(): Array<{ hour: string; requests: number; cost: number }> {
  const daily = getDailyRecords()
  const hours: Record<string, { requests: number; cost: number }> = {}

  for (let h = 0; h < 24; h++) {
    hours[`${h.toString().padStart(2, '0')}:00`] = { requests: 0, cost: 0 }
  }

  for (const r of daily) {
    const hour = new Date(r.timestamp).getHours()
    const key = `${hour.toString().padStart(2, '0')}:00`
    hours[key].requests += 1
    hours[key].cost += r.costEstimate
  }

  return Object.entries(hours).map(([hour, stats]) => ({ hour, ...stats }))
}
