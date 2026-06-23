'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ModelSelector from './ModelSelector'
import ConversationHistory from './ConversationHistory'
import { useUsageStore } from '@/lib/store/usageStore'

export default function Sidebar() {
  const pathname = usePathname()
  const { dailyCost, budgetLimit } = useUsageStore()
  const pct = budgetLimit > 0 ? Math.min(100, (dailyCost / budgetLimit) * 100) : 0

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col bg-slate-800 border-r border-slate-700">
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-slate-700">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-vf-blue">
          <span className="text-xs font-black text-white">VF</span>
        </div>
        <div>
          <p className="text-sm font-bold text-white">VinFast AI</p>
          <p className="text-xs text-slate-400">EV Assistant</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex gap-1 px-2 py-2 border-b border-slate-700">
        <Link
          href="/"
          className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-medium transition-colors ${
            pathname === '/'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          Chat
        </Link>
        <Link
          href="/dashboard"
          className={`flex-1 rounded-lg px-3 py-1.5 text-center text-xs font-medium transition-colors ${
            pathname === '/dashboard'
              ? 'bg-slate-700 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
          }`}
        >
          Dashboard
        </Link>
      </nav>

      {/* Conversations */}
      <div className="flex flex-col gap-2 py-3 border-b border-slate-700 overflow-y-auto flex-1 min-h-0">
        <p className="px-5 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Conversations
        </p>
        <ConversationHistory />
      </div>

      {/* Model Selector */}
      <div className="border-t border-slate-700">
        <ModelSelector />
      </div>

      {/* Budget Bar */}
      {/* <div className="border-t border-slate-700 px-4 py-3">
        <div className="flex justify-between text-xs text-slate-400 mb-1.5">
          <span>Daily budget</span>
          <span>
            ${dailyCost.toFixed(4)} / ${budgetLimit.toFixed(2)}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              pct >= 90
                ? 'bg-rose-500'
                : pct >= 70
                  ? 'bg-amber-500'
                  : 'bg-vf-blue'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div> 
      </div>*/}
    </aside>
  )
}
