import type { NextRequest } from 'next/server'
import { getBudgetLimit, getBudgetStatus, setBudgetLimit } from '@/lib/services/budget-guard'

export const dynamic = 'force-dynamic'

export async function GET() {
  return Response.json(getBudgetStatus())
}

export async function POST(req: NextRequest) {
  const { limit } = (await req.json()) as { limit: number }
  if (typeof limit !== 'number' || limit < 0) {
    return Response.json({ error: 'Invalid limit' }, { status: 400 })
  }
  setBudgetLimit(limit)
  const status = getBudgetStatus()
  return Response.json({ ...status, limit: getBudgetLimit() })
}
