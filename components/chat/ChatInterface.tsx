'use client'

import { useEffect, useRef, useCallback, useState } from 'react'
import { useChatStore } from '@/lib/store/chatStore'
import { useUsageStore } from '@/lib/store/usageStore'
import type { ModelId } from '@/lib/ai/types'
import MessageBubble from './MessageBubble'
import InputBar from './InputBar'

interface SSEMeta {
  type: 'meta'
  model: ModelId
  wasOverridden: boolean
  reason?: string
}
interface SSEToken {
  type: 'token'
  content: string
}
interface SSEThinking {
  type: 'thinking'
  content: string
}
interface SSEDone {
  type: 'done'
  usage: {
    id: string
    model: ModelId
    provider: string
    inputTokens: number
    outputTokens: number
    costEstimate: number
    timestamp: number
    latencyMs: number
  }
}
interface SSEError {
  type: 'error'
  error: string
}
type SSEEvent = SSEMeta | SSEToken | SSEThinking | SSEDone | SSEError

export default function ChatInterface() {
  const {
    getCurrentConversation,
    selectedModel,
    routingMode,
    isStreaming,
    hasHydrated,
    addMessage,
    appendToMessage,
    appendThinkingToMessage,
    updateMessageMeta,
    finalizeMessage,
    markMessageStopped,
    removeMessage,
    setStreaming,
    createConversation,
    currentConversationId,
  } = useChatStore()

  const { addRecord } = useUsageStore()
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  // Tracks the assistant message currently being streamed so the unmount
  // cleanup can finalize it without relying on stale closure values.
  const streamingAssistantIdRef = useRef<string | null>(null)
  const isAtBottomRef = useRef(true)       // tracks whether user is near the bottom
  const prevMsgCountRef = useRef(0)        // distinguishes new messages from token appends
  const [stoppedMessageId, setStoppedMessageId] = useState<string | null>(null)
  const conversation = getCurrentConversation()

  // Distance from bottom within this threshold counts as "at bottom"
  const SCROLL_THRESHOLD = 100

  useEffect(() => {
    if (!hasHydrated) return
    if (!currentConversationId) createConversation()
  }, [hasHydrated, currentConversationId, createConversation])

  // On unmount (navigation away): abort any in-flight request and reset all
  // streaming state so the component starts clean on the next mount.
  // Uses getState() directly to avoid stale closure captures.
  useEffect(() => {
    return () => {
      // 1. Kill the in-flight fetch — this triggers the AbortError catch path
      //    inside sendMessage / continueGeneration, which runs asynchronously
      //    AFTER unmount and will also call setStreaming(false) and clean up
      //    the message. The steps below handle the synchronous / immediate cleanup.
      abortControllerRef.current?.abort()
      abortControllerRef.current = null

      // 2. Finalize any message that is still marked isStreaming in the store.
      //    Without this the bubble shows the "Thinking…" indicator forever on
      //    the next visit because isStreaming never transitions to false.
      const assistantId = streamingAssistantIdRef.current
      if (assistantId) {
        const store = useChatStore.getState()
        const msg = store
          .getCurrentConversation()
          ?.messages.find((m) => m.id === assistantId)
        if (msg?.isStreaming) {
          if (msg.content) {
            store.markMessageStopped(assistantId)
          } else {
            store.removeMessage(assistantId)
          }
        }
        streamingAssistantIdRef.current = null
      }

      // 3. Reset the store flag synchronously so the remounted component reads
      //    isStreaming = false and enables the input immediately.
      useChatStore.getState().setStreaming(false)
    }
  }, []) // empty deps — intentionally runs only on unmount

  // Update isAtBottomRef on every scroll — ref keeps this out of the render cycle
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current
    if (!el) return
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    isAtBottomRef.current = distFromBottom <= SCROLL_THRESHOLD
  }, [SCROLL_THRESHOLD])

  // Intelligent auto-scroll: only follow new content when user is already at the bottom
  useEffect(() => {
    const messages = conversation?.messages ?? []
    const count = messages.length
    const isNewMessage = count > prevMsgCountRef.current
    prevMsgCountRef.current = count

    if (!isAtBottomRef.current) return

    if (isNewMessage) {
      // New message added — smooth scroll so the transition feels intentional
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    } else {
      // Streaming token — instant jump to avoid scroll animation jitter
      const el = scrollContainerRef.current
      if (el) el.scrollTop = el.scrollHeight
    }
  }, [conversation?.messages])

  // Shared SSE reading loop — used by both sendMessage and continueGeneration
  const executeStream = useCallback(
    async (
      requestMessages: Array<{ role: 'user' | 'assistant'; content: string }>,
      assistantId: string,
      controller: AbortController,
    ) => {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: requestMessages, model: selectedModel, routingMode }),
        signal: controller.signal,
      })

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}: Failed to connect to AI service`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let resolvedModel: ModelId = selectedModel
      let wasOverridden = false
      let overrideReason: string | undefined
      // Loading state persists until the very first content token or thinking token.
      // Only then is the "Thinking..." indicator replaced by real streaming text.
      let hasReceivedFirstChunk = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const event = JSON.parse(line.slice(6)) as SSEEvent

            if (event.type === 'meta') {
              resolvedModel = event.model
              wasOverridden = event.wasOverridden
              overrideReason = event.reason
              // updateMessageMeta ONLY updates metadata fields — it never touches
              // isStreaming, so the loading indicator stays visible until the first token.
              updateMessageMeta(assistantId, { model: resolvedModel, wasOverridden, overrideReason })
            } else if (event.type === 'thinking') {
              hasReceivedFirstChunk = true
              appendThinkingToMessage(assistantId, event.content)
            } else if (event.type === 'token') {
              hasReceivedFirstChunk = true
              appendToMessage(assistantId, event.content)
            } else if (event.type === 'done') {
              finalizeMessage(assistantId, { model: resolvedModel, wasOverridden, overrideReason })
              addRecord(event.usage)
            } else if (event.type === 'error') {
              finalizeMessage(assistantId, { content: `Error: ${event.error}` })
            }
          } catch {
            // Skip malformed SSE lines
          }
        }
      }

      // If the stream closed without a 'done' event and no chunk ever arrived
      // (e.g. immediate disconnect), finalize to avoid a stuck loading bubble.
      if (!hasReceivedFirstChunk) {
        finalizeMessage(assistantId, { content: '' })
      }
    },
    [selectedModel, routingMode, updateMessageMeta, finalizeMessage, appendToMessage, appendThinkingToMessage, addRecord],
  )

  // When abort fires: keep partial if content exists, discard empty placeholder
  const handleAbort = useCallback(
    (assistantId: string) => {
      const partial = useChatStore
        .getState()
        .getCurrentConversation()
        ?.messages.find((m) => m.id === assistantId)?.content
      if (partial) {
        markMessageStopped(assistantId)
        setStoppedMessageId(assistantId)
      } else {
        removeMessage(assistantId)
      }
    },
    [markMessageStopped, removeMessage],
  )

  const stopGeneration = useCallback(() => {
    abortControllerRef.current?.abort()
  }, [])

  const sendMessage = useCallback(
    async (text: string) => {
      if (isStreaming) return
      setStoppedMessageId(null)
      // User initiated — always scroll to bottom to reveal the response
      isAtBottomRef.current = true

      addMessage({ role: 'user', content: text })
      const assistantId = addMessage({
        role: 'assistant',
        content: '',
        isStreaming: true,
        model: selectedModel,
      })
      setStreaming(true)

      const controller = new AbortController()
      abortControllerRef.current = controller
      streamingAssistantIdRef.current = assistantId

      // Build history — same pattern as original (user msg already in store + appended again)
      const conv = useChatStore.getState().getCurrentConversation()
      const historyMessages = (conv?.messages ?? [])
        .filter((m) => !m.isStreaming)
        .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

      try {
        await executeStream(
          [...historyMessages, { role: 'user', content: text }],
          assistantId,
          controller,
        )
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          handleAbort(assistantId)
        } else {
          finalizeMessage(assistantId, {
            content: `Connection error: ${err instanceof Error ? err.message : 'Unknown'}`,
          })
        }
      } finally {
        abortControllerRef.current = null
        streamingAssistantIdRef.current = null
        setStreaming(false)
      }
    },
    [
      isStreaming,
      selectedModel,
      addMessage,
      finalizeMessage,
      setStreaming,
      executeStream,
      handleAbort,
    ],
  )

  // Re-sends the full conversation history so the model continues where it left off
  const continueGeneration = useCallback(async () => {
    if (isStreaming || !stoppedMessageId) return
    setStoppedMessageId(null)
    // User initiated — always scroll to bottom to follow the continuation
    isAtBottomRef.current = true

    addMessage({ role: 'user', content: 'Continue from the previous response.' })
    const assistantId = addMessage({
      role: 'assistant',
      content: '',
      isStreaming: true,
      model: selectedModel,
    })
    setStreaming(true)

    const controller = new AbortController()
    abortControllerRef.current = controller
    streamingAssistantIdRef.current = assistantId

    // History includes: all prior turns + stopped partial + new "Continue" user message.
    // The new streaming assistant placeholder is excluded by the isStreaming filter.
    const conv = useChatStore.getState().getCurrentConversation()
    const requestMessages = (conv?.messages ?? [])
      .filter((m) => !m.isStreaming)
      .map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))

    try {
      await executeStream(requestMessages, assistantId, controller)
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        handleAbort(assistantId)
      } else {
        finalizeMessage(assistantId, {
          content: `Connection error: ${err instanceof Error ? err.message : 'Unknown'}`,
        })
      }
    } finally {
      abortControllerRef.current = null
      streamingAssistantIdRef.current = null
      setStreaming(false)
    }
  }, [
    isStreaming,
    stoppedMessageId,
    selectedModel,
    addMessage,
    finalizeMessage,
    setStreaming,
    executeStream,
    handleAbort,
  ])

  const messages = conversation?.messages ?? []

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-6"
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-vf-blue/20 border border-vf-blue/30">
              <span className="text-2xl font-black text-vf-blue">VF</span>
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-100">
                VinFast EV Assistant
              </h2>
              <p className="mt-1 text-sm text-slate-400 max-w-md">
                Ask me anything about VinFast electric vehicles — models,
                charging, range, pricing, and more.
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-6 max-w-3xl mx-auto">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Input */}
      <div className="border-t border-slate-700 px-4 py-4 bg-slate-800/50">
        <div className="max-w-3xl mx-auto">
          <InputBar
            onSend={sendMessage}
            onStop={stopGeneration}
            onContinue={continueGeneration}
            disabled={isStreaming}
            isStopped={!!stoppedMessageId}
          />
        </div>
      </div>
    </div>
  )
}
