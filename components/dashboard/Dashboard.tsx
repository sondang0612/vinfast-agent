'use client'

import ApiSettings from './ApiSettings'

export default function Dashboard() {
  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        <div>
          <h1 className="text-xl font-bold text-slate-100">AI Provider Settings</h1>
          <p className="text-sm text-slate-400">
            Configure connection details for each AI provider. Changes take
            effect on the next message.
          </p>
        </div>
        <ApiSettings />
      </div>
    </div>
  )
}
