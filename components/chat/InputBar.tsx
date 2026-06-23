'use client'

import { useRef, useState, useCallback } from 'react'

interface Props {
  onSend: (text: string) => void
  onStop?: () => void
  onContinue?: () => void
  disabled?: boolean   // true while streaming
  isStopped?: boolean  // true after abort with partial response
}

export default function InputBar({ onSend, onStop, onContinue, disabled, isStopped }: Props) {
  const [text, setText] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const submit = useCallback(() => {
    const trimmed = text.trim()
    if (!trimmed || disabled) return
    onSend(trimmed)
    setText('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [text, disabled, onSend])

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value)
    const ta = e.target
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`
  }

  const SUGGESTIONS = [
    'Compare VF 8 vs Tesla Model Y',
    'How do I charge my VinFast at home?',
    'What is the range of VF 9?',
    'Tell me about VinFast warranty',
  ]

  return (
    <div className="flex flex-col gap-2">
      {/* Continue banner — shown after a stopped generation */}
      {isStopped && !disabled && onContinue && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2">
          <span className="text-xs text-amber-400">Generation stopped — resume from where it left off?</span>
          <button
            onClick={onContinue}
            className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/30 border border-amber-500/30 transition-colors"
          >
            <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Continue
          </button>
        </div>
      )}

      {/* Suggestion chips (only when idle and empty) */}
      {!text && !disabled && !isStopped && (
        <div className="flex flex-wrap gap-2 px-1">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onSend(s)}
              className="rounded-full bg-slate-700/60 px-3 py-1 text-xs text-slate-300 hover:bg-vf-blue/20 hover:text-vf-blue border border-slate-600/50 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2 rounded-2xl bg-slate-700/80 border border-slate-600/60 px-4 py-3 focus-within:border-vf-blue/50 transition-colors">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder="Ask me anything about VinFast EVs…"
          rows={1}
          className="flex-1 resize-none bg-transparent text-sm text-slate-100 placeholder:text-slate-500 outline-none leading-relaxed disabled:opacity-50"
          style={{ maxHeight: '200px', overflowY: 'auto' }}
        />

        {/* Stop button during streaming */}
        {disabled && onStop ? (
          <button
            onClick={onStop}
            title="Stop generation"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-500/20 text-red-400 border border-red-500/30 hover:bg-red-500/30 transition-all"
          >
            <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="1" />
            </svg>
          </button>
        ) : (
          /* Normal send button */
          <button
            onClick={submit}
            disabled={!text.trim() || disabled}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vf-blue text-white transition-all hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        )}
      </div>
      <p className="text-center text-xs text-slate-600">
        {disabled ? 'Generating… click ■ to stop' : 'Press Enter to send · Shift+Enter for newline'}
      </p>
    </div>
  )
}
