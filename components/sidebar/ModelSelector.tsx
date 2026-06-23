'use client'

import { MODEL_CONFIGS, type ModelId, type RoutingMode } from '@/lib/ai/types'
import { useChatStore } from '@/lib/store/chatStore'
import { useUsageStore } from '@/lib/store/usageStore'

const CLOUD_MODELS: ModelId[] = ['deepseek-chat', 'deepseek-reasoner']

export default function ModelSelector() {
  const { selectedModel, routingMode, setSelectedModel, setRoutingMode } =
    useChatStore()
  const { isLocked } = useUsageStore()

  const switchMode = (mode: RoutingMode) => {
    setRoutingMode(mode)
    if (mode === 'local') {
      setSelectedModel('ollama-qwen3')
    } else if (!CLOUD_MODELS.includes(selectedModel)) {
      setSelectedModel('deepseek-chat')
    }
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        AI Provider
      </span>

      {isLocked && (
        <div className="rounded-lg bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-xs text-rose-400">
          Budget exceeded — locked to free local model
        </div>
      )}

      {/* Mode toggle */}
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-900 p-1">
        {(
          [
            { mode: 'local', label: 'Local' },
            { mode: 'cloud', label: 'Cloud' },
          ] as { mode: RoutingMode; label: string }[]
        ).map(({ mode, label }) => (
          <button
            key={mode}
            disabled={isLocked && mode === 'cloud'}
            onClick={() => switchMode(mode)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              routingMode === mode
                ? 'bg-vf-blue text-white shadow'
                : 'text-slate-400 hover:text-white'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Local — single fixed option */}
      {routingMode === 'local' && (
        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2.5">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-sm font-medium text-slate-200">
              {MODEL_CONFIGS['ollama-qwen3'].name}
            </span>
            <span className="ml-auto rounded px-1.5 py-0.5 text-xs font-medium bg-emerald-500/20 text-emerald-400">
              Free
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 pl-4">
            {MODEL_CONFIGS['ollama-qwen3'].description}
          </p>
        </div>
      )}

      {/* Cloud — DeepSeek model picker */}
      {routingMode === 'cloud' && (
        <div className="flex flex-col gap-1">
          {CLOUD_MODELS.map((id) => {
            const m = MODEL_CONFIGS[id]
            const isSelected = selectedModel === id
            return (
              <button
                key={id}
                onClick={() => setSelectedModel(id)}
                className={`flex items-start gap-2 rounded-lg px-3 py-2.5 text-left transition-all border ${
                  isSelected
                    ? 'bg-vf-blue/15 border-vf-blue/30'
                    : 'hover:bg-slate-700/50 border-transparent'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-200 truncate">
                      {m.name}
                    </span>
                    {id === 'deepseek-reasoner' && (
                      <span className="shrink-0 rounded px-1.5 py-0.5 text-xs font-medium bg-purple-500/20 text-purple-400">
                        Thinking
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {m.description}
                  </p>
                </div>
                {isSelected && (
                  <div className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-vf-blue" />
                )}
              </button>
            )
          })}

          <p className="px-1 text-xs text-slate-600 mt-1">
            Requires <code className="text-slate-500">DEEPSEEK_API_KEY</code>
          </p>
        </div>
      )}
    </div>
  )
}
