import { and, eq, gte, lt, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categories, transactions } from '@/lib/db/schema'
import { unauthorized, userFromRequest } from '@/lib/auth'
import { periodRange, type Period } from '@/lib/time'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PERIODS: Period[] = ['day', 'week', 'month', 'year']

export async function GET(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const url = new URL(req.url)
  const period = (url.searchParams.get('period') ?? 'day') as Period
  const kind = url.searchParams.get('kind') === 'income' ? 'income' : 'expense'
  const accountId = Number(url.searchParams.get('accountId')) || null
  const anchor = url.searchParams.get('anchor')
    ? new Date(url.searchParams.get('anchor')!)
    : new Date()

  if (!PERIODS.includes(period)) return Response.json({ error: 'bad period' }, { status: 400 })

  const { from, to, label } = periodRange(period, anchor, user.timezone)
  const db = getDb()

  const scope = [eq(transactions.userId, user.id)]
  if (accountId) scope.push(eq(transactions.accountId, accountId))

  const byCategory = await db
    .select({
      categoryId: transactions.categoryId,
      name: sql<string>`coalesce(${categories.name}, 'Без категории')`,
      emoji: sql<string>`coalesce(${categories.emoji}, '🧾')`,
      total: sql<string>`sum(${transactions.amount})`,
      count: sql<number>`count(*)::int`,
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        ...scope,
        eq(transactions.kind, kind),
        gte(transactions.occurredAt, from),
        lt(transactions.occurredAt, to),
      ),
    )
    .groupBy(transactions.categoryId, categories.name, categories.emoji)
    .orderBy(sql`sum(${transactions.amount}) desc`)

  const balanceRows = await db
    .select({
      kind: transactions.kind,
      total: sql<string>`sum(${transactions.amount})`,
    })
    .from(transactions)
    .where(and(...scope))
    .groupBy(transactions.kind)

  const income = Number(balanceRows.find((r) => r.kind === 'income')?.total ?? 0)
  const expense = Number(balanceRows.find((r) => r.kind === 'expense')?.total ?? 0)
  const total = byCategory.reduce((acc, r) => acc + Number(r.total), 0)

  return Response.json({
    period,
    kind,
    label,
    from: from.toISOString(),
    to: to.toISOString(),
    total,
    balance: income - expense,
    byCategory: byCategory.map((r) => ({
      categoryId: r.categoryId,
      name: r.name,
      emoji: r.emoji,
      total: Number(r.total),
      count: r.count,
      share: total > 0 ? Number(r.total) / total : 0,
    })),
  })
}
