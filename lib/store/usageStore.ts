'use client'

import { create } from 'zustand'
import type { ModelId } from '@/lib/ai/types'

export interface ClientUsageRecord {
  id: string
  model: ModelId
  provider: string
  inputTokens: number
  outputTokens: number
  costEstimate: number
  timestamp: number
  latencyMs: number
}

interface UsageState {
  records: ClientUsageRecord[]
  budgetLimit: number
  dailyCost: number
  isLocked: boolean
  switchStatus: 'LOCAL' | 'CLOUD' | 'LOCKED'

  addRecord: (record: ClientUsageRecord) => void
  setBudgetLimit: (limit: number) => Promise<void>
  refreshFromServer: () => Promise<void>
}

export const useUsageStore = create<UsageState>()((set) => ({
  records: [],
  budgetLimit: 5.0,
  dailyCost: 0,
  isLocked: false,
  switchStatus: 'LOCAL',

  addRecord: (record) => {
    set((s) => {
      const records = [...s.records, record]
      const dailyCost = s.dailyCost + record.costEstimate
      const isLocked = dailyCost >= s.budgetLimit
      return {
        records,
        dailyCost,
        isLocked,
        switchStatus: isLocked ? 'LOCKED' : s.switchStatus as 'LOCAL' | 'CLOUD' | 'LOCKED',
      }
    })
  },

  setBudgetLimit: async (limit) => {
    await fetch('/api/budget', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit }),
    })
    set((s) => ({
      budgetLimit: limit,
      isLocked: s.dailyCost >= limit,
    }))
  },

  refreshFromServer: async () => {
    const [usageRes, budgetRes] = await Promise.all([
      fetch('/api/usage'),
      fetch('/api/budget'),
    ])
    if (!usageRes.ok || !budgetRes.ok) return
    const usage = await usageRes.json()
    const budget = await budgetRes.json()
    set({
      records: usage.records ?? [],
      dailyCost: usage.dailyCost ?? 0,
      budgetLimit: budget.limit ?? 5.0,
      isLocked: budget.isExceeded ?? false,
      switchStatus: budget.isExceeded ? 'LOCKED' : 'LOCAL',
    })
  },
}))
