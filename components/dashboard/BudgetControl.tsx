'use client'

import { useState } from 'react'
import { useUsageStore } from '@/lib/store/usageStore'

export default function BudgetControl() {
  const { budgetLimit, dailyCost, isLocked, switchStatus, setBudgetLimit } =
    useUsageStore()
  const [input, setInput] = useState(String(budgetLimit))
  const [saving, setSaving] = useState(false)

  const remaining = Math.max(0, budgetLimit - dailyCost)
  const pct = budgetLimit > 0 ? Math.min(100, (dailyCost / budgetLimit) * 100) : 0

  const save = async () => {
    const v = parseFloat(input)
    if (isNaN(v) || v < 0) return
    setSaving(true)
    await setBudgetLimit(v)
    setSaving(false)
  }

  const STATUS_COLOR = {
    LOCAL: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
    CLOUD: 'text-vf-blue bg-vf-blue/10 border-vf-blue/20',
    LOCKED: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  }

  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-slate-200">Budget Control</h3>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_COLOR[switchStatus]}`}
        >
          {switchStatus}
        </span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="rounded-lg bg-slate-700/50 px-3 py-2">
          <p className="text-xs text-slate-400">Daily Budget</p>
          <p className="text-lg font-bold text-slate-100">${budgetLimit.toFixed(2)}</p>
        </div>
        <div className="rounded-lg bg-slate-700/50 px-3 py-2">
          <p className="text-xs text-slate-400">Used Today</p>
          <p className={`text-lg font-bold ${isLocked ? 'text-rose-400' : 'text-slate-100'}`}>
            ${dailyCost.toFixed(4)}
          </p>
        </div>
        <div className="rounded-lg bg-slate-700/50 px-3 py-2">
          <p className="text-xs text-slate-400">Remaining</p>
          <p className="text-lg font-bold text-emerald-400">${remaining.toFixed(4)}</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs text-slate-400 mb-1">
          <span>Usage</span>
          <span>{pct.toFixed(1)}%</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              pct >= 90 ? 'bg-rose-500' : pct >= 70 ? 'bg-amber-500' : 'bg-vf-blue'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Budget setter */}
      <div className="flex items-center gap-2">
        <span className="text-sm text-slate-400">$</span>
        <input
          type="number"
          min="0"
          step="0.5"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="flex-1 rounded-lg bg-slate-700 border border-slate-600 px-3 py-2 text-sm text-slate-100 outline-none focus:border-vf-blue/50"
        />
        <button
          onClick={save}
          disabled={saving}
          className="rounded-lg bg-vf-blue px-4 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50 transition-colors"
        >
          {saving ? 'Saving…' : 'Set'}
        </button>
      </div>

      {isLocked && (
        <div className="mt-3 rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-xs text-rose-400">
          Budget exceeded — all requests are automatically routed to Qwen3 (free local model).
        </div>
      )}
    </div>
  )
}
