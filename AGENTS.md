<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

---

# VinFast AI — Agent Context

## 1. What this project is

A streaming chat assistant for VinFast electric vehicles, branded "VinBot". Users ask questions about EV models, charging, range, and pricing. The system routes queries to either a free local AI (Ollama) or a paid cloud AI (DeepSeek) based on user preference and daily budget.

**Two pages:**
- `/` — chat interface
- `/dashboard` — usage analytics and cost breakdown

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.9 (App Router) — **not stable Next.js 13/14** |
| UI | React 19.2.4, Tailwind CSS 4.x |
| State | Zustand 5.x (`persist` middleware for chat history) |
| Charts | Recharts 3.x |
| Local AI | Ollama running `qwen3:4b` at `OLLAMA_BASE_URL` |
| Cloud AI | DeepSeek API (`deepseek-chat`, `deepseek-reasoner`) |
| Storage | **In-memory only** — no database. Usage/budget reset on server restart. |

**Required env vars:**
```
OLLAMA_BASE_URL=http://<host>:11434   # defaults to http://13.229.239.190:11434
DEEPSEEK_API_KEY=<key>                # required for cloud mode
```

---

## 3. Architecture

```
Browser
  │
  ├─ ChatInterface (React)
  │     └─ POST /api/chat  ──────────────────────────────────────┐
  │                                                               │
  │                                                     Next.js API Route
  │                                                       app/api/chat/route.ts
  │                                                               │
  │                                                       resolveModel()       ← routing mode
  │                                                       guardModel()         ← budget check
  │                                                       createAdapter()      ← factory
  │                                                               │
  │                                           ┌──────────────────┴──────────────────┐
  │                                     OllamaAdapter                      DeepSeekAdapter
  │                                  POST /api/chat (NDJSON)          POST /chat/completions (SSE)
  │                                      (local)                               (cloud)
  │                                           └──────────────────┬──────────────────┘
  │                                                               │
  │                                                    SSE stream back to browser
  │                                                    data: { type, content/usage/... }
  │
  └─ ChatInterface reads SSE → Zustand store → MessageBubble renders
```

**SSE event types** (from `/api/chat`):
```
{ type: 'meta',    model, wasOverridden, reason }
{ type: 'thinking', content }   ← reasoning tokens (Qwen3 / DeepSeek-R1)
{ type: 'token',   content }    ← answer tokens
{ type: 'done',    usage }      ← final usage stats
{ type: 'error',   error }
```

---

## 4. AI providers

### Models
```typescript
'ollama-qwen3'       → OllamaAdapter('qwen3:4b')   — local, free, supports thinking
'deepseek-chat'      → DeepSeekAdapter('deepseek-chat')    — cloud, fast
'deepseek-reasoner'  → DeepSeekAdapter('deepseek-reasoner') — cloud, thinking model
```

### Routing logic (`lib/ai/router.ts`)
- `local` mode → always `ollama-qwen3`
- `cloud` mode → selected DeepSeek model
- Budget exceeded → forced back to `ollama-qwen3` (budget guard override)

### Ollama adapter (`lib/ai/ollama-adapter.ts`)
- Endpoint: `POST /api/chat` (NOT `/api/generate`)
- Format: `{ model, messages: [{role, content, thinking?}], stream: true }`
- Response parsing: `chunk.message.content` (answer) + `chunk.message.thinking` (reasoning)
- Thinking tokens yielded as `{ content: ..., isThinking: true }`

### DeepSeek adapter (`lib/ai/deepseek-adapter.ts`)
- Endpoint: `POST /chat/completions` (OpenAI-compatible SSE)
- Reasoning via `delta.reasoning_content` → yielded as `{ content: ..., isThinking: true }`

### Shared `AIProvider` interface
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
  isThinking?: boolean   // true → rendered in collapsible reasoning block
  done: boolean
  inputTokens?: number
  outputTokens?: number
  error?: string
}
```

---

## 5. Abort / Stop / Continue

**Full signal chain:**
```
User clicks Stop
  → ChatInterface: abortControllerRef.current.abort()
  → fetch('/api/chat', { signal }) → aborted
  → req.signal fires in route.ts
  → passed to adapter.stream(..., req.signal)
  → Ollama/DeepSeek fetch aborted → inference stops
```

**Key details:**
- `reader.cancel()` must be `.catch(() => {})` — it returns a Promise and Node.js undici throws `ResponseAborted` (not `AbortError`) on abort
- Catch blocks use `signal?.aborted` as source of truth, NOT `err.name === 'AbortError'`
- Route catch checks: `req.signal.aborted || name === 'AbortError' || name === 'ResponseAborted'`
- Partial responses are saved as `isStopped: true` messages if content > 0; empty placeholders are `removeMessage()`-d
- Continue = new request with full history + user message `"Continue from the previous response."`

---

## 6. State management

### `chatStore` (persisted to localStorage, key: `vinfast-chat`)
```typescript
ChatMessage {
  id, role, content, thinking?,
  isThinking?,   // true while receiving reasoning tokens
  isStopped?,    // true after user abort with partial content
  isStreaming?,  // true during active stream
  model?, wasOverridden?, overrideReason?,
  timestamp
}
```
Key actions: `addMessage`, `appendToMessage`, `appendThinkingToMessage`, `finalizeMessage`, `markMessageStopped`, `removeMessage`

### `usageStore` (in-memory, NOT persisted)
Tracks cost records, daily spend, budget limit, lock status. Syncs with `/api/budget` and `/api/usage`.

---

## 7. Folder structure

```
app/
  page.tsx                  — chat page (Sidebar + ChatInterface)
  dashboard/page.tsx        — analytics page
  api/
    chat/route.ts           — SSE streaming endpoint (main AI route)
    budget/route.ts         — GET/POST daily budget
    usage/route.ts          — GET usage stats

lib/
  ai/
    types.ts                — ModelId, StreamChunk, AIProvider, GenerateOptions, MODEL_CONFIGS
    router.ts               — createAdapter(), resolveModel()
    ollama-adapter.ts       — Ollama /api/chat streaming
    deepseek-adapter.ts     — DeepSeek streaming (OpenAI-compat SSE)
  services/
    budget-guard.ts         — in-memory budget enforcement, guardModel()
    usage-tracker.ts        — in-memory usage records, getDailyCost()
    cost-estimator.ts       — token→cost math
  store/
    chatStore.ts            — Zustand chat + conversation state
    usageStore.ts           — Zustand usage/budget state

components/
  chat/
    ChatInterface.tsx       — orchestrates send/stop/continue, SSE reader, scroll logic
    MessageBubble.tsx       — renders user/assistant messages, thinking block, loading state
    InputBar.tsx            — textarea + send/stop/continue buttons
  sidebar/
    Sidebar.tsx             — nav, conversation list, model selector
    ModelSelector.tsx       — local/cloud toggle + model picker
    ConversationHistory.tsx — conversation list
  dashboard/
    Dashboard.tsx           — analytics wrapper
    UsageChart.tsx          — hourly chart (Recharts)
    CostBreakdown.tsx       — per-model cost table
    BudgetControl.tsx       — budget limit input
```

---

## 8. Development rules

**State**
- Never bypass Zustand actions by mutating state directly
- `chatStore` persists — migration in `persist.migrate` handles version bumps
- `usageStore` is NOT persisted — do not add `persist` to it

**Streaming**
- Always thread `signal` from `req.signal` (route) → `adapter.stream()` → `fetch()`
- Never add `console.error` on AbortError/ResponseAborted — these are expected control flow
- `reader.cancel()` returns a Promise; always `.catch(() => {})` it in abort listeners

**API contracts — do NOT change without updating all consumers:**
- SSE event shape `{ type, content/usage/... }` (ChatInterface parses this)
- `StreamChunk` fields used by `route.ts`
- `GenerateOptions` shape used by both adapters
- `ChatMessage` fields used by `MessageBubble`

**Adding a new AI provider:**
1. Implement `AIProvider` interface (both `generate` and `stream` with `signal?`)
2. Add `ModelId` to `types.ts`
3. Add `ModelConfig` to `MODEL_CONFIGS`
4. Add case to `createAdapter()` in `router.ts`
5. Handle `AbortError` / abort correctly in the streaming loop

**Do NOT:**
- Call `finalizeMessage` for mid-stream events — it always sets `isStreaming: false`, which kills the loading indicator. Use `updateMessageMeta` for the SSE `meta` event.
- Change Ollama endpoint back to `/api/generate` — it uses `/api/chat`
- Remove `isThinking` distinction — the thinking UI depends on it
- Add `persist` to `usageStore`
- Use `err.name === 'AbortError'` alone — also check `signal?.aborted` and `'ResponseAborted'`

---

## 9. System prompt

VinBot's persona is defined in `VINFAST_SYSTEM_PROMPT` inside `lib/ai/types.ts`. It is injected at the API route level on every request — do not pass it from the frontend.
