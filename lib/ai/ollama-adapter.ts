import type { AIProvider, GenerateOptions, StreamChunk } from "./types";

interface OllamaChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
  thinking?: string; // Qwen3 thinking models stream reasoning here
}

interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: OllamaChatMessage;
  done: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
  total_duration?: number;
  load_duration?: number;
}

export class OllamaAdapter implements AIProvider {
  private model: string;
  private baseUrl: string;

  constructor(model = "qwen3:4b", config?: { baseUrl?: string }) {
    this.model = model;
    this.baseUrl =
      config?.baseUrl?.trim() ||
      process.env.OLLAMA_BASE_URL ||
      "http://13.229.239.190:11434";
  }

  private buildMessages(
    messages: GenerateOptions["messages"],
    systemPrompt?: string,
  ): OllamaChatMessage[] {
    const result: OllamaChatMessage[] = [];
    if (systemPrompt) result.push({ role: "system", content: systemPrompt });
    for (const msg of messages) {
      if (
        msg.role === "user" ||
        msg.role === "assistant" ||
        msg.role === "system"
      ) {
        result.push({ role: msg.role, content: msg.content });
      }
    }
    return result;
  }

  async generate(
    options: GenerateOptions,
    signal?: AbortSignal,
  ): Promise<string> {
    const messages = this.buildMessages(options.messages, options.systemPrompt);

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, messages, stream: true }),
      signal,
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
    if (!res.body) throw new Error("No response body from Ollama");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let full = "";

    // reader.cancel() returns a Promise — swallow it to prevent unhandled rejection
    signal?.addEventListener("abort", () => { reader.cancel().catch(() => {}) }, { once: true });

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const chunk = JSON.parse(line) as OllamaChatResponse;
            console.log("OLLAMA CHUNK", chunk);
            const token = chunk.message?.content ?? "";
            if (token.length > 0) full += token;
            if (chunk.done) return full;
          } catch {
            /* skip malformed */
          }
        }
      }
    } catch (err) {
      // Use signal.aborted as source of truth — undici throws 'ResponseAborted'
      // (not 'AbortError') so name-checking is unreliable across Node versions
      if (!signal?.aborted) throw err;
    }
    return full;
  }

  async *stream(
    options: GenerateOptions,
    signal?: AbortSignal,
  ): AsyncGenerator<StreamChunk> {
    const messages = this.buildMessages(options.messages, options.systemPrompt);

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: this.model, messages, stream: true }),
      signal,
    });
    console.log(res);

    if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
    if (!res.body) throw new Error("No response body from Ollama");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let inputTokens = 0;
    let outputTokens = 0;

    // reader.cancel() returns a Promise — swallow it to prevent unhandled rejection
    signal?.addEventListener("abort", () => { reader.cancel().catch(() => {}) }, { once: true });

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const chunk = JSON.parse(line) as OllamaChatResponse;
            console.log("OLLAMA CHUNK", chunk);

            if (chunk.prompt_eval_count) inputTokens = chunk.prompt_eval_count;
            if (chunk.eval_count) outputTokens = chunk.eval_count;

            if (chunk.done) {
              if (buffer.trim()) {
                try {
                  const last = JSON.parse(buffer) as OllamaChatResponse;
                  console.log("OLLAMA CHUNK", last);
                  const lastThinking = last.message?.thinking ?? "";
                  const lastToken = last.message?.content ?? "";
                  if (lastThinking.length > 0) yield { content: lastThinking, isThinking: true, done: false };
                  if (lastToken.length > 0) yield { content: lastToken, done: false };
                } catch {
                  /* ignore */
                }
                buffer = "";
              }
              yield { content: "", done: true, inputTokens, outputTokens };
              return;
            }

            const thinking = chunk.message?.thinking ?? "";
            const token = chunk.message?.content ?? "";
            if (thinking.length > 0) {
              yield { content: thinking, isThinking: true, done: false };
            }
            if (token.length > 0) {
              yield { content: token, done: false };
            }
          } catch {
            // Skip malformed lines
          }
        }
      }
    } catch (err) {
      // Use signal.aborted as source of truth — undici throws 'ResponseAborted'
      // (not 'AbortError') so name-checking is unreliable across Node versions
      if (!signal?.aborted) throw err;
      // Aborted: reader cancelled — fall through to final done chunk
    }

    yield { content: "", done: true, inputTokens, outputTokens };
  }
}
