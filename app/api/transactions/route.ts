import { and, desc, eq, gte, lt } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categories, transactions } from '@/lib/db/schema'
import { unauthorized, userFromRequest } from '@/lib/auth'
import { createEntry, EntryError } from '@/lib/entries'
import { periodRange, type Period } from '@/lib/time'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PERIODS: Period[] = ['day', 'week', 'month', 'year']

export async function GET(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const url = new URL(req.url)
  const accountId = Number(url.searchParams.get('accountId')) || null
  const period = url.searchParams.get('period')
  const anchorParam = url.searchParams.get('anchor')
  const limit = Math.min(Number(url.searchParams.get('limit')) || 200, 500)

  const filters = [eq(transactions.userId, user.id)]
  if (accountId) filters.push(eq(transactions.accountId, accountId))

  if (period && PERIODS.includes(period as Period)) {
    const anchor = anchorParam ? new Date(anchorParam) : new Date()
    const { from, to } = periodRange(period as Period, anchor, user.timezone)
    filters.push(gte(transactions.occurredAt, from), lt(transactions.occurredAt, to))
  }

  const rows = await getDb()
    .select({
      id: transactions.id,
      accountId: transactions.accountId,
      kind: transactions.kind,
      amount: transactions.amount,
      currency: transactions.currency,
      note: transactions.note,
      source: transactions.source,
      occurredAt: transactions.occurredAt,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryEmoji: categories.emoji,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(...filters))
    .orderBy(desc(transactions.occurredAt), desc(transactions.id))
    .limit(limit)

  return Response.json({ transactions: rows })
}

export async function POST(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  try {
    const row = await createEntry(user, { ...(await req.json()), source: 'app' })
    return Response.json({ transaction: row }, { status: 201 })
  } catch (err) {
    if (err instanceof EntryError) return Response.json({ error: err.message }, { status: 400 })
    throw err
  }
}
