'use client'

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts'

interface HourlyStat {
  hour: string
  requests: number
  cost: number
}

interface Props {
  data: HourlyStat[]
}

export default function UsageChart({ data }: Props) {
  return (
    <div className="rounded-xl bg-slate-800 border border-slate-700 p-5">
      <h3 className="mb-4 text-sm font-semibold text-slate-200">
        Requests & Cost — Today (Hourly)
      </h3>
      {data.every((d) => d.requests === 0) ? (
        <div className="flex h-48 items-center justify-center text-sm text-slate-500">
          No requests yet today
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={data} margin={{ top: 4, right: 0, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="hour"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              tickLine={false}
              interval={2}
            />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} tickLine={false} />
            <Tooltip
              contentStyle={{
                background: '#1e293b',
                border: '1px solid #334155',
                borderRadius: '8px',
                fontSize: '12px',
              }}
              labelStyle={{ color: '#94a3b8' }}
              itemStyle={{ color: '#e2e8f0' }}
              formatter={(v, name) =>
                name === 'cost'
                  ? [`$${Number(v).toFixed(5)}`, 'Cost']
                  : [Number(v), 'Requests']
              }
            />
            <Bar dataKey="requests" fill="#0052cc" radius={[3, 3, 0, 0]} name="requests" />
            <Bar dataKey="cost" fill="#00A3E0" radius={[3, 3, 0, 0]} name="cost" />
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  )
}
