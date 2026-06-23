import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { getOllamaKey } from '@/lib/config/ollama-key'

export const dynamic = 'force-dynamic'

const COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export async function GET() {
  const cookieStore = await cookies()

  // Ollama URL is not sensitive — return cookie or env default
  const ollamaApiUrl =
    cookieStore.get('ollama_api_url')?.value ?? process.env.OLLAMA_BASE_URL ?? ''

  // DeepSeek URL: same treatment as Ollama URL
  const deepseekApiUrl =
    cookieStore.get('deepseek_api_url')?.value ?? process.env.DEEPSEEK_BASE_URL ?? ''

  // DeepSeek API key: return cookie only — never leak the server env secret
  const deepseekApiKey = cookieStore.get('deepseek_api_key')?.value ?? ''

  const res = NextResponse.json({ ollamaApiUrl, deepseekApiUrl, deepseekApiKey })

  // Issue the HttpOnly ollama_key session cookie so /api/chat can validate
  // requests before routing them to Ollama. Never readable by browser JS.
  res.cookies.set('ollama_key', getOllamaKey(), {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: COOKIE_MAX_AGE,
  })

  return res
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    ollamaApiUrl?: string
    deepseekApiUrl?: string
    deepseekApiKey?: string
  }

  const res = NextResponse.json({ success: true })

  const opts = { sameSite: 'strict' as const, path: '/', maxAge: COOKIE_MAX_AGE }

  if (typeof body.ollamaApiUrl === 'string') {
    res.cookies.set('ollama_api_url', body.ollamaApiUrl.trim(), opts)
  }
  if (typeof body.deepseekApiUrl === 'string') {
    res.cookies.set('deepseek_api_url', body.deepseekApiUrl.trim(), opts)
  }
  if (typeof body.deepseekApiKey === 'string') {
    res.cookies.set('deepseek_api_key', body.deepseekApiKey.trim(), opts)
  }

  return res
}
