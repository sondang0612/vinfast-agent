# VinFast AI — EV Assistant

A streaming chat assistant for VinFast electric vehicles. Users ask questions about EV models, charging, range, and pricing. The system routes queries to either a free local AI (Ollama) or a paid cloud AI (DeepSeek) based on user preference and daily budget.

---

## Features

- **Streaming chat** with real-time token output
- **Two AI providers**: local Ollama (free) and DeepSeek cloud (paid)
- **Thinking tokens**: collapsible reasoning block for DeepSeek Reasoner and Qwen3
- **Stop & Continue**: abort mid-stream and resume from where it left off
- **Conversation history**: multiple named conversations, persisted in localStorage
- **Budget guard**: automatically falls back to the free local model when daily spend exceeds the configured limit
- **Provider settings**: override API URLs and keys from the dashboard without touching `.env`

---

## Supported AI providers

| Model | ID | Provider | Cost |
|---|---|---|---|
| Qwen3 4B | `ollama-qwen3` | Local (Ollama) | Free |
| DeepSeek V3 | `deepseek-chat` | DeepSeek API | ~$0.001 / 1K tokens |
| DeepSeek R1 | `deepseek-reasoner` | DeepSeek API | ~$0.022 / 1K tokens |

---

## Prerequisites

- **Node.js** 18 or later
- **Ollama** running locally or on a remote host (for local model)
- **DeepSeek API key** (for cloud models)

Install Ollama and pull the model:
```bash
ollama pull qwen3:4b
```

---

## Setup

**1. Clone and install dependencies**
```bash
npm install
```

**2. Configure environment variables**

Copy the example file and fill in your values:
```bash
cp .env.local.example .env.local
```

Edit `.env.local`:
```env
# Ollama local model endpoint
OLLAMA_BASE_URL=http://localhost:11434

# DeepSeek cloud API (required for cloud mode)
DEEPSEEK_API_KEY=sk-your-key-here
DEEPSEEK_BASE_URL=https://api.deepseek.com
```

`DEEPSEEK_BASE_URL` defaults to `https://api.deepseek.com` and is optional.
`OLLAMA_BASE_URL` defaults to `http://13.229.239.190:11434` if unset.

**3. Run the development server**
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

**4. (Production) Build and start**
```bash
npm run build
npm start
```

---

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `OLLAMA_BASE_URL` | No | `http://13.229.239.190:11434` | Ollama server endpoint |
| `DEEPSEEK_API_KEY` | Cloud mode only | — | DeepSeek API key |
| `DEEPSEEK_BASE_URL` | No | `https://api.deepseek.com` | DeepSeek API base URL |

---

## Usage

### Chat page (`/`)

1. Choose a provider in the sidebar — **Local** (Ollama, free) or **Cloud** (DeepSeek)
2. In cloud mode, pick between **DeepSeek Chat** (fast) or **DeepSeek Reasoner** (deep reasoning)
3. Type a question and press **Enter** or click Send
4. Click **■ Stop** during generation to abort
5. Click **Continue** in the banner to resume from where the response stopped
6. Click **New conversation** in the sidebar to start a fresh thread

### Dashboard (`/dashboard`)

Override AI provider connection settings without restarting the server. Settings are stored as browser cookies and take effect on the next message.

**Ollama**
- **API URL** — override `OLLAMA_BASE_URL` (e.g. point to a remote Ollama instance)

**DeepSeek**
- **API URL** — override `DEEPSEEK_BASE_URL` (e.g. a self-hosted OpenAI-compatible proxy)
- **API Key** — override `DEEPSEEK_API_KEY` (stored in browser, never sent to third parties other than DeepSeek)

Leave any field blank to use the server environment default.

---

## Project structure

```
app/
  page.tsx                — chat page
  dashboard/page.tsx      — provider settings page
  api/
    chat/route.ts         — SSE streaming endpoint
    config/route.ts       — provider config + session key
    budget/route.ts       — daily budget management
    usage/route.ts        — usage records and stats

lib/
  ai/                     — provider adapters and routing
  config/                 — runtime config resolution and Ollama key
  services/               — budget guard, usage tracking, cost estimation
  store/                  — Zustand state (chat + usage)

components/
  chat/                   — ChatInterface, MessageBubble, InputBar
  sidebar/                — Sidebar, ModelSelector, ConversationHistory
  dashboard/              — Dashboard, ApiSettings
```

---

## Architecture notes

- **Streaming**: Server-Sent Events (SSE) from `/api/chat` to the browser. The server streams tokens as `data: { type, content }` lines.
- **Thinking tokens**: Qwen3 and DeepSeek Reasoner emit reasoning before the answer. These render in a collapsible "Thinking" block above the response.
- **Budget guard**: tracked server-side in memory. Resets on server restart. When daily spend reaches the configured limit, all cloud requests are silently redirected to Ollama.
- **Storage**: no database. Conversation history lives in localStorage (client). Usage records live in server memory.
- **Ollama security**: an internal UUID is generated on server start and issued to the browser as an HttpOnly cookie. Every Ollama request is validated against this key; requests without it are rejected with HTTP 401.
