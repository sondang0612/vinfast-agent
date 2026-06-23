'use client'

import { useEffect, useState } from 'react'
import { useUsageStore } from '@/lib/store/usageStore'
import BudgetControl from './BudgetControl'
import UsageChart from './UsageChart'
import CostBreakdown from './CostBreakdown'
import type { ModelId } from '@/lib/ai/types'

interface ServerData {
  dailyCost: number
  modelBreakdown: Array<{ model: ModelId; requests: number; cost: number; tokens: number }>
  hourlyStats: Array<{ hour: string; requests: number; cost: number }>
  records: Array<{
    id: string
    model: ModelId
    provider: string
    inputTokens: number
    outputTokens: number
    costEstimate: number
    timestamp: number
    latencyMs: number
    userId: string
  }>
}

export default function Dashboard() {
  const { refreshFromServer } = useUsageStore()
  const [data, setData] = useState<ServerData | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = async () => {
    setLoading(true)
    await refreshFromServer()
    const res = await fetch('/api/usage')
    if (res.ok) setData(await res.json())
    setLoading(false)
  }

  useEffect(() => {
    refresh()
    const id = setInterval(refresh, 10_000)
    return () => clearInterval(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totalRequests = data?.records.length ?? 0
  const totalTokens = data?.records.reduce(
    (s, r) => s + r.inputTokens + r.outputTokens,
    0,
  ) ?? 0
  const avgLatency =
    totalRequests > 0
      ? Math.round(
          (data?.records.reduce((s, r) => s + r.latencyMs, 0) ?? 0) /
            totalRequests,
        )
      : 0

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto flex flex-col gap-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-100">
              Enterprise Dashboard
            </h1>
            <p className="text-sm text-slate-400">
              Real-time AI usage monitoring for VinFast EV Assistant
            </p>
          </div>
          <button
            onClick={refresh}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-600 transition-colors disabled:opacity-50"
          >
            <svg
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            {
              label: 'Total Requests',
              value: totalRequests.toString(),
              sub: 'today',
              color: 'text-vf-blue',
            },
            {
              label: 'Total Tokens',
              value: totalTokens.toString(),
              sub: 'in + out',
              color: 'text-purple-400',
            },
            {
              label: 'Daily Cost',
              value: `$${(data?.dailyCost ?? 0).toFixed(4)}`,
              sub: 'USD',
              color: 'text-amber-400',
            },
            {
              label: 'Avg Latency',
              value: avgLatency > 0 ? `${avgLatency}ms` : '—',
              sub: 'per request',
              color: 'text-emerald-400',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-xl bg-slate-800 border border-slate-700 p-4"
            >
              <p className="text-xs text-slate-400">{kpi.label}</p>
              <p className={`text-2xl font-bold mt-1 ${kpi.color}`}>
                {kpi.value}
              </p>
              <p className="text-xs text-slate-600 mt-0.5">{kpi.sub}</p>
            </div>
          ))}
        </div>

        {/* Budget Control */}
        <BudgetControl />

        {/* Charts */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <UsageChart data={data?.hourlyStats ?? []} />
          <CostBreakdown data={data?.modelBreakdown ?? []} />
        </div>

        {/* Recent Requests */}
        <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
          <h3 className="mb-4 text-sm font-semibold text-slate-200">
            Recent Requests
          </h3>
          {totalRequests === 0 ? (
            <p className="text-sm text-slate-500 py-4 text-center">
              No requests yet
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-slate-500 border-b border-slate-700">
                    <th className="py-2 text-left">Model</th>
                    <th className="py-2 text-left">Provider</th>
                    <th className="py-2 text-right">In Tokens</th>
                    <th className="py-2 text-right">Out Tokens</th>
                    <th className="py-2 text-right">Cost</th>
                    <th className="py-2 text-right">Latency</th>
                    <th className="py-2 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="text-slate-300 divide-y divide-slate-700/50">
                  {[...(data?.records ?? [])]
                    .reverse()
                    .slice(0, 20)
                    .map((r) => (
                      <tr key={r.id}>
                        <td className="py-2">{r.model}</td>
                        <td className="py-2 capitalize">{r.provider}</td>
                        <td className="py-2 text-right">{r.inputTokens}</td>
                        <td className="py-2 text-right">{r.outputTokens}</td>
                        <td className="py-2 text-right">
                          ${r.costEstimate.toFixed(6)}
                        </td>
                        <td className="py-2 text-right">{r.latencyMs}ms</td>
                        <td className="py-2 text-right text-slate-500" suppressHydrationWarning>
                          {new Date(r.timestamp).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
