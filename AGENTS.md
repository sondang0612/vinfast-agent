# VinFast AI — Agent Context

> **Read this file in full before modifying any code.**
> This is NOT the Next.js you know — Next.js 16.2.9 has breaking API changes. Read `node_modules/next/dist/docs/` before touching Route Handlers or the cookies API.

---

## 1. What this project is

A streaming chat assistant for VinFast electric vehicles, branded **VinBot**. Users ask questions about EV models, charging, range, and pricing. The system routes queries to either a free local AI (Ollama) or a paid cloud AI (DeepSeek) based on user choice and daily budget.

**Two pages:**
- `/` — chat interface (send, stop, continue)
- `/dashboard` — AI provider configuration only (Ollama URL, DeepSeek URL + Key)

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.9 (App Router) — not stable Next.js 13/14 |
| UI | React 19.2.4, Tailwind CSS 4.x |
| State | Zustand 5.x (`persist` for chat history; in-memory for usage) |
| Charts | Recharts 3.x (installed but not rendered in current dashboard) |
| Local AI | Ollama running `qwen3:4b` at `OLLAMA_BASE_URL` |
| Cloud AI | DeepSeek API (`deepseek-chat`, `deepseek-reasoner`) |
| Storage | In-memory only — no database. Usage/budget reset on server restart. |

---

## 3. Architecture

```
Browser
  │
  ├─ StoreProvider (mount effect)
  │     └─ GET /api/config ──────────────────────────────────────────┐
  │           seeds HttpOnly ollama_key cookie                       │
  │                                                                   │
  ├─ ChatInterface
  │     └─ POST /api/chat  ──────────────────────────────────────────┤
  │           { messages, model, routingMode }                       │
  │                                                                   │
  │                                                         Next.js Route Handler
  │                                                         app/api/chat/route.ts
  │                                                                   │
  │                                                         resolveModel()    ← routing mode
  │                                                         guardModel()      ← budget check
  │                                                         validateOllamaKey()← cookie auth
  │                                                         resolveRuntimeConfig() ← cookie→env
  │                                                         createAdapter()   ← factory
  │                                                                   │
  │                                           ┌──────────────────────┴──────────────────────┐
  │                                     OllamaAdapter                          DeepSeekAdapter
  │                                  POST /api/chat (NDJSON)          POST /chat/completions (SSE)
  │                                  qwen3:4b (local)                 deepseek-chat / -reasoner
  │                                           └──────────────────────┬──────────────────────┘
  │                                                                   │
  │                                                    SSE stream back to browser
  │                                                    data: { type, ... }
  │
  └─ ChatInterface SSE reader → Zustand chatStore → MessageBubble renders
```

---

## 4. SSE event types

All events from `POST /api/chat` follow this shape:

```
{ type: 'meta',     model, wasOverridden, reason }   ← sent first, before any tokens
{ type: 'thinking', content }                          ← reasoning tokens (Qwen3 / DeepSeek-R1)
{ type: 'token',    content }                          ← answer tokens
{ type: 'done',     usage }                            ← final usage stats
{ type: 'error',    error }                            ← on failure
```

`meta` arrives before the first token. Use `updateMessageMeta` for it — **never `finalizeMessage`**. Calling `finalizeMessage` for `meta` would set `isStreaming: false` and kill the loading indicator prematurely.

---

## 5. AI providers

### Models

| ModelId | Adapter | Provider | Cost |
|---|---|---|---|
| `ollama-qwen3` | `OllamaAdapter('qwen3:4b')` | Local | Free |
| `deepseek-chat` | `DeepSeekAdapter('deepseek-chat')` | DeepSeek | Paid |
| `deepseek-reasoner` | `DeepSeekAdapter('deepseek-reasoner')` | DeepSeek | Paid |

### Routing logic (`lib/ai/router.ts`)
- `local` mode → always `ollama-qwen3`
- `cloud` mode → selected DeepSeek model
- Budget exceeded → always `ollama-qwen3` (budget guard override, regardless of mode)

### Ollama adapter (`lib/ai/ollama-adapter.ts`)
- Endpoint: `POST /api/chat` (NOT `/api/generate`)
- Request body: `{ model, messages: [{role, content, thinking?}], stream: true }`
- NDJSON response: `chunk.message.content` (answer) + `chunk.message.thinking` (reasoning)
- Thinking tokens yielded as `{ content, isThinking: true, done: false }`
- Constructor accepts `config?: { baseUrl?: string }` — injected from `RuntimeConfig`

### DeepSeek adapter (`lib/ai/deepseek-adapter.ts`)
- Endpoint: `POST /chat/completions` (OpenAI-compatible SSE)
- Reasoning via `delta.reasoning_content` → `{ content, isThinking: true }`
- Constructor accepts `config?: { apiKey?: string; baseUrl?: string }`

### `AIProvider` interface (`lib/ai/types.ts`)
```typescript
interface AIProvider {
  generate(options: GenerateOptions, signal?: AbortSignal): Promise<string>
  stream(options: GenerateOptions, signal?: AbortSignal): AsyncGenerator<StreamChunk>
}
```

### `StreamChunk`
```typescript
interface StreamChunk {
  content: string
  isThinking?: boolean
  done: boolean
  inputTokens?: number
  outputTokens?: number
  error?: string
}
```

---

## 6. Config system (`lib/config/`)

### Ollama internal key (`ollama-key.ts`)
```typescript
// Generated once per server process — resets on server restart
const OLLAMA_INTERNAL_KEY: string = randomUUID()
```
- Issued to the browser as an **HttpOnly SameSite=Strict** cookie named `ollama_key`
- `GET /api/config` sets this cookie on every call
- `StoreProvider` calls `GET /api/config` on mount — so the cookie is seeded before any chat request
- `POST /api/chat` validates this cookie for Ollama requests → `{ message: 'Invalid Ollama Key' }` HTTP 401 if missing/wrong
- **Never expose this key in the dashboard or any client-readable response**

### Runtime config resolution (`runtime-config.ts`)
Priority: **cookie → environment variable → hardcoded default**

| Field | Cookie | Env var | Default |
|---|---|---|---|
| `ollamaBaseUrl` | `ollama_api_url` | `OLLAMA_BASE_URL` | `http://13.229.239.190:11434` |
| `deepseekBaseUrl` | `deepseek_api_url` | `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` |
| `deepseekApiKey` | `deepseek_api_key` | `DEEPSEEK_API_KEY` | `''` |

### Config API (`app/api/config/route.ts`)
- `GET` — returns `{ ollamaApiUrl, deepseekApiUrl, deepseekApiKey }` + sets `ollama_key` HttpOnly cookie
  - `ollamaApiUrl` / `deepseekApiUrl`: returns cookie or env default (URLs are not sensitive)
  - `deepseekApiKey`: returns cookie value only — **never returns the env secret**
- `POST` — writes `ollama_api_url`, `deepseek_api_url`, `deepseek_api_key` cookies (30-day max-age)

---

## 7. Abort / Stop / Continue

### Full signal chain
```
User clicks Stop
  → ChatInterface: abortControllerRef.current.abort()
  → fetch('/api/chat', { signal }) aborted
  → req.signal fires in route.ts
  → passed to adapter.stream(..., req.signal)
  → Ollama/DeepSeek fetch aborted → inference stops
```

### Critical abort details
- `reader.cancel()` returns a Promise — always `.catch(() => {})` it, or Node.js throws `uncaughtException: ResponseAborted`
- Catch blocks use `signal?.aborted` as source of truth, NOT `err.name === 'AbortError'` — undici throws `ResponseAborted`, not `AbortError`
- Route abort catch: `req.signal.aborted || name === 'AbortError' || name === 'ResponseAborted'`
- Partial responses → `markMessageStopped` + "Continue" banner; empty placeholders → `removeMessage`
- Continue = new request with full history + `"Continue from the previous response."` user message

---

## 8. Navigation safety

`ChatInterface` mounts at `/` and unmounts when navigating to `/dashboard`. Without cleanup, `isStreaming` stays `true` in the Zustand store, freezing the input and breaking the Stop button on the next mount.

### Fix (unmount `useEffect` with empty deps):
1. `abortControllerRef.current?.abort()` — kills the in-flight fetch
2. Checks `streamingAssistantIdRef.current` for a stuck message → `markMessageStopped` or `removeMessage`
3. `useChatStore.getState().setStreaming(false)` — synchronous reset so the remounted component sees `isStreaming = false` immediately

`streamingAssistantIdRef` is set at stream start and cleared in the `finally` block. The cleanup uses `useChatStore.getState()` directly to avoid stale closure captures.

---

## 9. State management

### `chatStore` (persisted to localStorage, key: `vinfast-chat`)
```typescript
ChatMessage {
  id, role, content, thinking?,
  isThinking?,     // true while actively receiving thinking chunks
  isStopped?,      // true after user abort with partial content
  isStreaming?,    // true during active stream
  model?, wasOverridden?, overrideReason?,
  timestamp
}
```

Key actions:

| Action | When to use |
|---|---|
| `addMessage` | New user or assistant message |
| `appendToMessage` | SSE `token` event (also clears `isThinking`) |
| `appendThinkingToMessage` | SSE `thinking` event |
| `updateMessageMeta` | SSE `meta` event — **does NOT touch `isStreaming`** |
| `finalizeMessage` | SSE `done` event or error — **always sets `isStreaming: false`** |
| `markMessageStopped` | After user abort with partial content |
| `removeMessage` | After user abort with no content |

### `usageStore` (in-memory, NOT persisted)
- Tracks cost records, daily spend, budget limit, lock status
- Syncs with `/api/budget` and `/api/usage`
- **Never add `persist` to this store**

---

## 10. Folder structure

```
app/
  page.tsx                    — chat page (Sidebar + ChatInterface)
  dashboard/page.tsx          — settings page (Sidebar + Dashboard)
  api/
    chat/route.ts             — SSE streaming endpoint (core AI route)
    config/route.ts           — GET/POST provider config + ollama_key cookie
    budget/route.ts           — GET/POST daily budget (server-side only)
    usage/route.ts            — GET usage records and stats (server-side only)

lib/
  ai/
    types.ts                  — ModelId, StreamChunk, AIProvider, MODEL_CONFIGS, VINFAST_SYSTEM_PROMPT
    router.ts                 — createAdapter(modelId, config), resolveModel()
    ollama-adapter.ts         — Ollama /api/chat NDJSON streaming
    deepseek-adapter.ts       — DeepSeek OpenAI-compatible SSE streaming
  config/
    ollama-key.ts             — OLLAMA_INTERNAL_KEY singleton, getOllamaKey(), validateOllamaKey()
    runtime-config.ts         — resolveRuntimeConfig() cookie→env resolution
  services/
    budget-guard.ts           — in-memory budget enforcement, guardModel()
    usage-tracker.ts          — in-memory usage records, getDailyCost()
    cost-estimator.ts         — token→cost math
  store/
    chatStore.ts              — Zustand chat + conversation state (persisted)
    usageStore.ts             — Zustand usage/budget state (in-memory)

components/
  chat/
    ChatInterface.tsx         — SSE reader, stop/continue, scroll, unmount cleanup
    MessageBubble.tsx         — renders messages, thinking block, loading state
    InputBar.tsx              — textarea, Send/Stop/Continue buttons
  sidebar/
    Sidebar.tsx               — nav links, conversation list, model selector
    ModelSelector.tsx         — Local/Cloud toggle + DeepSeek model picker
    ConversationHistory.tsx   — conversation CRUD
  dashboard/
    Dashboard.tsx             — AI Provider Settings page wrapper
    ApiSettings.tsx           — Ollama URL + DeepSeek URL/Key forms
  StoreProvider.tsx           — triggers Zustand rehydration + seeds ollama_key cookie
```

---

## 11. Development rules

### Streaming pipeline — handle with extreme care
The three layers are tightly coupled:
```
ChatInterface (fetch + SSE reader)
  → app/api/chat/route.ts (ReadableStream + for-await)
    → OllamaAdapter / DeepSeekAdapter (fetch + reader)
```
- Adapter changes → verify `StreamChunk` shape matches what `route.ts` expects
- Route changes → verify SSE event shape matches what `ChatInterface` parses
- ChatInterface changes → verify store actions match `chatStore` signatures

### State rules
- Never bypass Zustand actions by mutating state directly
- `chatStore` persists — `persist.migrate` handles version bumps; increment `version` on schema changes
- `usageStore` is NOT persisted — never add `persist`
- `isStreaming` must always be reset in the `finally` block of `sendMessage`/`continueGeneration`

### Adding a new AI provider
1. Implement `AIProvider` interface (both `generate` and `stream` with `signal?`)
2. Add `ModelId` to `types.ts`
3. Add `ModelConfig` to `MODEL_CONFIGS`
4. Add constructor config fields for URL/key injection
5. Add case to `createAdapter()` in `router.ts`
6. Handle `AbortError` / abort correctly — use `signal?.aborted`, not name checks

### Do NOT
- Call `finalizeMessage` for mid-stream events — use `updateMessageMeta` for the `meta` SSE event
- Change Ollama endpoint to `/api/generate` — it uses `/api/chat`
- Merge `message.thinking` and `message.content` — they render separately
- Remove `signal` threading from any layer of the streaming pipeline
- Add `persist` to `usageStore`
- Use `err.name === 'AbortError'` alone — also check `signal?.aborted` and `'ResponseAborted'`
- Refactor working abort/ResponseAborted handling — it looks unusual but is correct
- Add a database — the project intentionally uses in-memory storage
- Expose `OLLAMA_INTERNAL_KEY` or `DEEPSEEK_API_KEY` env values in any client response

---

## 12. System prompt

VinBot's persona is defined in `VINFAST_SYSTEM_PROMPT` inside `lib/ai/types.ts`. Injected at the API route level on every request — never pass it from the frontend.
