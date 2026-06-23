@AGENTS.md

---

# Claude-specific notes

## Reading order for a new task

1. Identify the layer: UI (`components/`), state (`lib/store/`), config (`lib/config/`), AI adapter (`lib/ai/`), or API route (`app/api/`)
2. Read the relevant file(s) before editing — do not infer current code from memory
3. For streaming changes: read `ollama-adapter.ts` + `app/api/chat/route.ts` + `ChatInterface.tsx` together — they are tightly coupled
4. For config changes: read `lib/config/runtime-config.ts` + `app/api/config/route.ts` + `app/api/chat/route.ts` together — cookie names must be consistent across all three

---

## Streaming is the core feature — handle with care

The entire data path:
```
ChatInterface (fetch + SSE reader)
  → app/api/chat/route.ts (ReadableStream + for-await on adapter)
    → OllamaAdapter / DeepSeekAdapter (fetch + NDJSON/SSE reader)
```

Any change in one layer ripples to the others:
- Adapter changes → verify `StreamChunk` shape matches what `route.ts` expects
- Route changes → verify SSE event shape matches what `ChatInterface` parses
- ChatInterface changes → verify store actions called match `chatStore` signatures

---

## Config system — cookie names matter

Four cookies are in play. Getting a name wrong causes silent failures:

| Cookie | HttpOnly | Purpose |
|---|---|---|
| `ollama_key` | Yes | Ollama request validation (never client-readable) |
| `ollama_api_url` | No | Ollama server URL override |
| `deepseek_api_url` | No | DeepSeek API URL override |
| `deepseek_api_key` | No | DeepSeek API key override |

Resolution priority: **cookie → environment variable → hardcoded default**.

`GET /api/config` must be called on app mount (done by `StoreProvider`) before any Ollama request can succeed — it seeds the `ollama_key` HttpOnly cookie. Without it, `/api/chat` returns HTTP 401.

---

## Abort handling is non-obvious

Node.js fetch (undici) throws `ResponseAborted`, not `AbortError`, when aborting a streaming response body. The existing code uses `signal?.aborted` as the authoritative check. Do not simplify this to `err.name === 'AbortError'`.

```typescript
// In adapters — correct pattern:
} catch (err) {
  if (!signal?.aborted) throw err
}

// In route.ts — correct pattern:
const isAbort = req.signal.aborted || errName === 'AbortError' || errName === 'ResponseAborted'
```

Also: `reader.cancel()` returns a Promise. Always `.catch(() => {})` it inside the abort listener or Node.js throws an unhandled rejection crash.

---

## Thinking tokens

Both Ollama (Qwen3) and DeepSeek-R1 emit reasoning before the answer. These flow as `isThinking: true` chunks. `MessageBubble` renders them in a collapsible block. The store tracks them in `message.thinking` (separate from `message.content`).

**Do not merge these fields.** `appendThinkingToMessage` accumulates `thinking`. `appendToMessage` accumulates `content` AND clears `isThinking` — this is intentional (it transitions the UI from "reasoning" to "answering").

---

## Loading state lifecycle

```
addMessage({ isStreaming: true, content: '' })   ← shows "Thinking..." dots
  ↓ SSE 'meta' event
  updateMessageMeta(id, { model, wasOverridden })  ← metadata only, isStreaming stays true
  ↓ first SSE 'thinking' event
  appendThinkingToMessage(id, chunk)               ← sets isThinking: true, shows reasoning block
  ↓ first SSE 'token' event
  appendToMessage(id, chunk)                       ← clears isThinking, shows content + cursor
  ↓ SSE 'done' event
  finalizeMessage(id, ...)                         ← sets isStreaming: false, stream ends
```

Never call `finalizeMessage` for the `meta` event — use `updateMessageMeta` instead.
`finalizeMessage` unconditionally sets `isStreaming: false`, which kills the loading indicator.

---

## Navigation safety — unmount cleanup

`ChatInterface` unmounts when navigating to Dashboard. Without cleanup, `isStreaming` stays `true` in the Zustand store indefinitely, freezing the input and breaking the Stop button on the next mount.

The existing unmount `useEffect(() => () => { ... }, [])` handles this:
1. Aborts the in-flight fetch via `abortControllerRef.current?.abort()`
2. Reads `streamingAssistantIdRef.current` to find the stuck message → `markMessageStopped` or `removeMessage`
3. Calls `useChatStore.getState().setStreaming(false)` synchronously during unmount

**Do not remove this effect.** Do not add dependencies to it — it must run only on unmount.

`streamingAssistantIdRef.current` is set immediately before `executeStream` is called and cleared in the `finally` block. These two assignments must stay in sync.

---

## What Claude should NOT do

- Do not refactor working streaming / abort / ResponseAborted handling — it looks unusual but is correct
- Do not add a database — the project intentionally uses in-memory storage
- Do not change the Ollama endpoint to `/api/generate` — it uses `/api/chat`
- Do not remove `signal` threading from any layer of the streaming pipeline
- Do not add `persist` to `usageStore`
- Do not call `finalizeMessage` for the SSE `meta` event — use `updateMessageMeta`
- Do not merge `message.thinking` and `message.content` — they are separate fields with separate render paths
- Do not remove the unmount cleanup `useEffect` from `ChatInterface`
- Do not expose `OLLAMA_INTERNAL_KEY` or `DEEPSEEK_API_KEY` in any client-readable API response
- Do not change cookie names without updating `app/api/config/route.ts`, `app/api/chat/route.ts`, and `lib/config/runtime-config.ts` together
