'use client'

import { useChatStore } from '@/lib/store/chatStore'

export default function ConversationHistory() {
  const {
    conversations,
    currentConversationId,
    selectConversation,
    deleteConversation,
    createConversation,
  } = useChatStore()

  return (
    <div className="flex flex-col gap-1 px-2">
      <button
        onClick={() => createConversation()}
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700/60 transition-colors border border-slate-600/50 hover:border-vf-blue/40"
      >
        <svg
          className="h-4 w-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 4v16m8-8H4"
          />
        </svg>
        New conversation
      </button>

      {conversations.length === 0 && (
        <p className="px-3 py-4 text-xs text-slate-500 text-center">
          No conversations yet
        </p>
      )}

      <div className="flex flex-col gap-0.5 mt-1">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            className={`group flex items-center gap-1 rounded-lg px-3 py-2 transition-colors cursor-pointer ${
              conv.id === currentConversationId
                ? 'bg-slate-700'
                : 'hover:bg-slate-700/50'
            }`}
            onClick={() => selectConversation(conv.id)}
          >
            <svg
              className="h-3.5 w-3.5 shrink-0 text-slate-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <span className="flex-1 truncate text-xs text-slate-300">
              {conv.title}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                deleteConversation(conv.id)
              }}
              className="hidden group-hover:flex h-5 w-5 shrink-0 items-center justify-center rounded text-slate-500 hover:text-rose-400 transition-colors"
            >
              <svg
                className="h-3 w-3"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
