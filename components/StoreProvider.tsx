'use client'

import { useEffect } from 'react'
import { useChatStore } from '@/lib/store/chatStore'

/**
 * Triggers Zustand persist rehydration after the first client render,
 * so the server render and the initial client render both use the same
 * initial state and hydration succeeds. State syncs with localStorage
 * only after mount, as a normal React update (not a hydration).
 */
export default function StoreProvider({
  children,
}: {
  children: React.ReactNode
}) {
  useEffect(() => {
    useChatStore.persist.rehydrate()
    // Hit GET /api/config to receive the HttpOnly ollama_key session cookie.
    // This must complete before the user can send any message to Ollama.
    fetch('/api/config').catch(() => {})
  }, [])

  return <>{children}</>
}
