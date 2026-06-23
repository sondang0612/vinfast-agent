@AGENTS.md

---

# Claude-specific notes

## Reading order for a new task
1. Identify the layer: UI (`components/`), state (`lib/store/`), AI adapter (`lib/ai/`), or API route (`app/api/`)
2. Read the relevant file(s) before editing — do not infer current code from memory
3. For streaming changes: read `ollama-adapter.ts` + `route.ts` + `ChatInterface.tsx` together — they are tightly coupled

## Streaming is the core feature — handle with care

The entire data path is:
```
ChatInterface (fetch + SSE reader)
  → app/api/chat/route.ts (ReadableStream + for-await on adapter)
    → OllamaAdapter / DeepSeekAdapter (fetch + NDJSON/SSE reader)
```

Any change in one layer ripples to the others. When editing:
- Adapter changes → verify `StreamChunk` shape matches what `route.ts` expects
- Route changes → verify SSE event shape matches what `ChatInterface` parses
- ChatInterface changes → verify store actions called match `chatStore` signatures

## Abort handling is non-obvious

Node.js fetch (undici) throws `ResponseAborted`, not `AbortError`, when aborting a streaming response body. Existing code uses `signal?.aborted` as the authoritative check. Do not simplify this to just `err.name === 'AbortError'`.

## Thinking tokens

Both Ollama (Qwen3) and DeepSeek-R1 emit reasoning before the answer. These flow as `isThinking: true` chunks. The `MessageBubble` renders them in a collapsible block. The store tracks them in `message.thinking` (separate from `message.content`). Do not merge these fields.

## What Claude should NOT do

- Do not refactor working streaming code "for clarity" — the abort and ResponseAborted handling looks unusual but is correct
- Do not add a database — the project intentionally uses in-memory storage
- Do not change the Ollama request body format (messages array with role/content/thinking)
- Do not remove `signal` threading from any layer of the streaming pipeline
- Do not add `persist` to `usageStore`
