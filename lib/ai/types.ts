export type ModelId = 'deepseek-chat' | 'deepseek-reasoner' | 'ollama-qwen3'

export type ProviderType = 'deepseek' | 'ollama'
export type RoutingMode = 'local' | 'cloud'
export type SwitchStatus = 'LOCAL' | 'CLOUD' | 'LOCKED'

export interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface GenerateOptions {
  messages: Message[]
  model: ModelId
  systemPrompt?: string
  maxTokens?: number
  temperature?: number
}

export interface StreamChunk {
  content: string
  isThinking?: boolean  // true when token is from reasoning_content / thinking field
  done: boolean
  inputTokens?: number
  outputTokens?: number
  error?: string
}

export interface AIProvider {
  generate(options: GenerateOptions, signal?: AbortSignal): Promise<string>
  stream(options: GenerateOptions, signal?: AbortSignal): AsyncGenerator<StreamChunk>
}

export interface ModelConfig {
  id: ModelId
  name: string
  provider: ProviderType
  costPer1kInputTokens: number
  costPer1kOutputTokens: number
  maxTokens: number
  description: string
  isFree: boolean
  badge: string
}

export const MODEL_CONFIGS: Record<ModelId, ModelConfig> = {
  'deepseek-chat': {
    id: 'deepseek-chat',
    name: 'DeepSeek Chat',
    provider: 'deepseek',
    costPer1kInputTokens: 0.00027,
    costPer1kOutputTokens: 0.0011,
    maxTokens: 64000,
    description: 'DeepSeek V3 — fast, capable, low cost',
    isFree: false,
    badge: 'Cloud',
  },
  'deepseek-reasoner': {
    id: 'deepseek-reasoner',
    name: 'DeepSeek Reasoner',
    provider: 'deepseek',
    costPer1kInputTokens: 0.00055,
    costPer1kOutputTokens: 0.0219,
    maxTokens: 64000,
    description: 'DeepSeek R1 — deep reasoning with thinking',
    isFree: false,
    badge: 'Cloud',
  },
  'ollama-qwen3': {
    id: 'ollama-qwen3',
    name: 'Qwen3 4B (Local)',
    provider: 'ollama',
    costPer1kInputTokens: 0,
    costPer1kOutputTokens: 0,
    maxTokens: 32768,
    description: 'Free local model — always available',
    isFree: true,
    badge: 'Free',
  },
}

export const VINFAST_SYSTEM_PROMPT = `You are VinBot, an expert AI assistant for VinFast electric vehicles. You help customers with:

- VinFast EV lineup: VF 3, VF 5, VF 6, VF 7, VF 8, VF 9, VFe34
- Charging guidance: home charging, DC fast charging, VinFast charging network
- Battery technology, range, and warranty details
- Test drive scheduling and dealership information
- Comparison with competitors (Tesla, BYD, Hyundai, KIA)
- EV ownership tips, eco-driving techniques, and maintenance
- Software updates, V2G (vehicle-to-grid) features
- VinFast financing, leasing, and subscription options

Tone: Professional, enthusiastic about sustainable transport, concise but thorough. When you don't know something specific, recommend contacting official VinFast support.`
