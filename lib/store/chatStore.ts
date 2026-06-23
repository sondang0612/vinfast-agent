'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ModelId, RoutingMode } from '@/lib/ai/types'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  thinking?: string      // accumulated reasoning text from Qwen3 thinking models
  isThinking?: boolean   // true while actively receiving thinking chunks
  isStopped?: boolean    // true when generation was aborted mid-stream
  model?: ModelId
  timestamp: number
  isStreaming?: boolean
  wasOverridden?: boolean
  overrideReason?: string
}

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
}

interface ChatState {
  conversations: Conversation[]
  currentConversationId: string | null
  selectedModel: ModelId
  routingMode: RoutingMode
  isStreaming: boolean
  hasHydrated: boolean

  setHasHydrated: (v: boolean) => void
  createConversation: () => string
  selectConversation: (id: string) => void
  deleteConversation: (id: string) => void
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => string
  setMessageContent: (msgId: string, content: string) => void
  appendToMessage: (msgId: string, chunk: string) => void
  appendThinkingToMessage: (msgId: string, chunk: string) => void
  updateMessageMeta: (msgId: string, meta: Pick<ChatMessage, 'model' | 'wasOverridden' | 'overrideReason'>) => void
  finalizeMessage: (msgId: string, extras?: Partial<ChatMessage>) => void
  markMessageStopped: (msgId: string) => void
  removeMessage: (msgId: string) => void
  setSelectedModel: (model: ModelId) => void
  setRoutingMode: (mode: RoutingMode) => void
  setStreaming: (streaming: boolean) => void
  getCurrentConversation: () => Conversation | undefined
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      conversations: [],
      currentConversationId: null,
      selectedModel: 'ollama-qwen3',
      routingMode: 'local',
      isStreaming: false,
      hasHydrated: false,

      setHasHydrated: (v) => set({ hasHydrated: v }),

      createConversation: () => {
        const id = crypto.randomUUID()
        const conv: Conversation = {
          id,
          title: 'New conversation',
          messages: [],
          createdAt: Date.now(),
        }
        set((s) => ({
          conversations: [conv, ...s.conversations],
          currentConversationId: id,
        }))
        return id
      },

      selectConversation: (id) => {
        set({ currentConversationId: id })
      },

      deleteConversation: (id) => {
        set((s) => {
          const filtered = s.conversations.filter((c) => c.id !== id)
          return {
            conversations: filtered,
            currentConversationId:
              s.currentConversationId === id
                ? (filtered[0]?.id ?? null)
                : s.currentConversationId,
          }
        })
      },

      addMessage: (msg) => {
        const id = crypto.randomUUID()
        const { currentConversationId, conversations, createConversation } = get()

        let convId = currentConversationId
        if (!convId) convId = createConversation()

        set((s) => ({
          conversations: s.conversations.map((c) => {
            if (c.id !== convId) return c
            const msgs = [...c.messages, { ...msg, id, timestamp: Date.now() }]
            // Auto-title from first user message
            const title =
              c.messages.length === 0 && msg.role === 'user'
                ? msg.content.slice(0, 50) + (msg.content.length > 50 ? '…' : '')
                : c.title
            return { ...c, messages: msgs, title }
          }),
        }))
        return id
      },

      setMessageContent: (msgId, content) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId ? { ...m, content } : m,
            ),
          })),
        }))
      },

      appendToMessage: (msgId, chunk) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId
                ? { ...m, content: m.content + chunk, isThinking: false }
                : m,
            ),
          })),
        }))
      },

      appendThinkingToMessage: (msgId, chunk) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId
                ? { ...m, thinking: (m.thinking ?? '') + chunk, isThinking: true }
                : m,
            ),
          })),
        }))
      },

      // Updates model/override metadata mid-stream without touching isStreaming.
      // Use this for the SSE 'meta' event; never use finalizeMessage for mid-stream updates.
      updateMessageMeta: (msgId, meta) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId ? { ...m, ...meta } : m,
            ),
          })),
        }))
      },

      finalizeMessage: (msgId, extras) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId ? { ...m, ...extras, isStreaming: false } : m,
            ),
          })),
        }))
      },

      markMessageStopped: (msgId) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.map((m) =>
              m.id === msgId ? { ...m, isStreaming: false, isThinking: false, isStopped: true } : m,
            ),
          })),
        }))
      },

      removeMessage: (msgId) => {
        set((s) => ({
          conversations: s.conversations.map((c) => ({
            ...c,
            messages: c.messages.filter((m) => m.id !== msgId),
          })),
        }))
      },

      setSelectedModel: (model) => set({ selectedModel: model }),
      setRoutingMode: (mode) => set({ routingMode: mode }),
      setStreaming: (streaming) => set({ isStreaming: streaming }),

      getCurrentConversation: () => {
        const { conversations, currentConversationId } = get()
        return conversations.find((c) => c.id === currentConversationId)
      },
    }),
    {
      name: 'vinfast-chat',
      version: 2,
      skipHydration: true,
      migrate: (persisted: unknown) => {
        // Reset any stale model/mode values from the old provider set
        const s = persisted as Partial<ChatState>
        const validModels = new Set<string>([
          'deepseek-chat',
          'deepseek-reasoner',
          'ollama-qwen3',
        ])
        const validModes = new Set<string>(['local', 'cloud'])
        return {
          ...s,
          selectedModel: validModels.has(s.selectedModel ?? '')
            ? s.selectedModel
            : 'ollama-qwen3',
          routingMode: validModes.has(s.routingMode ?? '')
            ? s.routingMode
            : 'local',
        }
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true)
      },
      partialize: (s) => ({
        conversations: s.conversations,
        currentConversationId: s.currentConversationId,
        selectedModel: s.selectedModel,
        routingMode: s.routingMode,
        // hasHydrated is runtime-only — never persisted
      }),
    },
  ),
)
