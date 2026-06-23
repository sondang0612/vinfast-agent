import { getAllRecords, getDailyCost, getModelBreakdown, getHourlyStats } from '@/lib/services/usage-tracker'

export const dynamic = 'force-dynamic'

export async function GET() {
  const records = getAllRecords()
  const dailyCost = getDailyCost()
  const modelBreakdown = getModelBreakdown()
  const hourlyStats = getHourlyStats()

  return Response.json({ records, dailyCost, modelBreakdown, hourlyStats })
}
