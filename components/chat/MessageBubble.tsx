'use client'

import { useState } from 'react'
import { MODEL_CONFIGS } from '@/lib/ai/types'
import type { ChatMessage } from '@/lib/store/chatStore'

interface Props {
  message: ChatMessage
}

export default function MessageBubble({ message }: Props) {
  const isUser = message.role === 'user'
  const modelConfig = message.model ? MODEL_CONFIGS[message.model] : null
  const [thinkingExpanded, setThinkingExpanded] = useState(true)

  // Never render a finished assistant message that has no content at all
  if (!isUser && !message.isStreaming && !message.content && !message.thinking) {
    return null
  }

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
          isUser
            ? 'bg-vf-blue text-white'
            : 'bg-slate-700 text-slate-300 border border-slate-600'
        }`}
      >
        {isUser ? 'U' : 'VF'}
      </div>

      {/* Bubble */}
      <div
        className={`flex flex-col gap-1 max-w-[75%] ${isUser ? 'items-end' : 'items-start'}`}
      >
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
            isUser
              ? 'bg-vf-blue text-white rounded-tr-sm'
              : 'bg-slate-700/80 text-slate-100 rounded-tl-sm border border-slate-600/50'
          }`}
        >
          {/* ── Thinking section (assistant only) ── */}
          {!isUser && message.thinking && (
            <div className="mt-1 mb-2 rounded-lg border-l-4 border-zinc-600 bg-zinc-900/40 p-3">
              <button
                onClick={() => setThinkingExpanded((v) => !v)}
                className="mb-1 flex w-full items-center gap-2 text-xs text-zinc-400 hover:text-zinc-300 transition-colors"
              >
                <span>🧠</span>
                <span>{message.isThinking ? 'Thinking…' : 'Thinking'}</span>
                {message.isThinking && (
                  <span className="ml-1 inline-flex gap-0.5">
                    <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400 [animation-delay:0ms]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                  </span>
                )}
                <span className="ml-auto text-zinc-600">
                  {thinkingExpanded ? '▲' : '▼'}
                </span>
              </button>

              {thinkingExpanded && (
                <div className="text-xs italic text-zinc-400 whitespace-pre-wrap leading-relaxed">
                  {message.thinking}
                </div>
              )}
            </div>
          )}

          {/* ── Phase 1: Loading — stream started, no tokens yet ── */}
          {!isUser && message.isStreaming && !message.content && !message.thinking && (
            <div className="flex items-center gap-2 py-0.5">
              <span className="text-sm text-slate-400">Thinking</span>
              <span className="inline-flex gap-1">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:0ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 [animation-delay:300ms]" />
              </span>
            </div>
          )}

          {/* ── Phase 2 / 3: Answer text with optional streaming cursor ── */}
          {message.content && (
            <div className="whitespace-pre-wrap">
              {message.thinking && <hr className="border-slate-600 my-2" />}
              {message.content}
              {message.isStreaming && !message.isThinking && (
                <span className="ml-1 inline-flex gap-0.5">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current opacity-70 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current opacity-70 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-current opacity-70 [animation-delay:300ms]" />
                </span>
              )}
            </div>
          )}
        </div>

        {/* Meta row */}
        <div
          className={`flex items-center gap-2 px-1 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
        >
          {modelConfig && (
            <span className="text-xs text-slate-500">{modelConfig.name}</span>
          )}
          {message.isStopped && (
            <span className="rounded px-1.5 py-0.5 text-xs bg-slate-600/40 text-slate-400 border border-slate-600/40">
              ■ Stopped
            </span>
          )}
          {message.wasOverridden && (
            <span className="rounded px-1.5 py-0.5 text-xs bg-amber-500/15 text-amber-400 border border-amber-500/20">
              Budget override
            </span>
          )}
          <span className="text-xs text-slate-600" suppressHydrationWarning>
            {new Date(message.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      </div>
    </div>
  )
}
