'use client'

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import { MODEL_CONFIGS, type ModelId } from '@/lib/ai/types'

interface ModelStat {
  model: ModelId
  requests: number
  cost: number
  tokens: number
}

interface Props {
  data: ModelStat[]
}

const COLORS = ['#0052cc', '#00A3E0', '#7c3aed', '#059669', '#d97706']

export default function CostBreakdown({ data }: Props) {
  const pieData = data
    .filter((d) => d.requests > 0)
    .map((d) => ({
      name: MODEL_CONFIGS[d.model]?.name ?? d.model,
      value: d.requests,
      cost: d.cost,
      tokens: d.tokens,
    }))

  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
      <h3 className="mb-4 text-sm font-semibold text-slate-200">
        Model Usage Breakdown
      </h3>

      {pieData.length === 0 ? (
        <div className="flex h-48 items-center justify-center text-sm text-slate-500">
          No data yet
        </div>
      ) : (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
              >
                {pieData.map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(v, name, props) => [
                  `${Number(v)} req · $${(props.payload?.cost as number ?? 0).toFixed(5)}`,
                  String(name),
                ]}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(v) => (
                  <span style={{ color: '#94a3b8', fontSize: 12 }}>{v}</span>
                )}
              />
            </PieChart>
          </ResponsiveContainer>

          {/* Table */}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500">
                  <th className="py-1 text-left">Model</th>
                  <th className="py-1 text-right">Requests</th>
                  <th className="py-1 text-right">Tokens</th>
                  <th className="py-1 text-right">Cost</th>
                </tr>
              </thead>
              <tbody className="text-slate-300">
                {data.map((d) => (
                  <tr key={d.model} className="border-t border-slate-700/50">
                    <td className="py-1.5">
                      {MODEL_CONFIGS[d.model]?.name ?? d.model}
                    </td>
                    <td className="py-1.5 text-right">{d.requests}</td>
                    <td className="py-1.5 text-right">
                      {d.tokens.toLocaleString()}
                    </td>
                    <td className="py-1.5 text-right">
                      ${d.cost.toFixed(5)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
