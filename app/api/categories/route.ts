import { asc, eq, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categories } from '@/lib/db/schema'
import { unauthorized, userFromRequest } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const rows = await getDb()
    .select()
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.sort), asc(categories.id))

  return Response.json({ categories: rows })
}

export async function POST(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const body = (await req.json()) as {
    name?: string
    emoji?: string
    kind?: 'expense' | 'income'
    keywords?: string[]
  }

  const name = body.name?.trim()
  if (!name) return Response.json({ error: 'Укажите название' }, { status: 400 })

  const kind = body.kind === 'income' ? 'income' : 'expense'
  const db = getDb()

  const [{ max }] = await db
    .select({ max: sql<number>`coalesce(max(${categories.sort}), 0)::int` })
    .from(categories)
    .where(eq(categories.userId, user.id))

  const [row] = await db
    .insert(categories)
    .values({
      userId: user.id,
      name,
      emoji: body.emoji?.trim() || '🏷️',
      kind,
      sort: max + 1,
      keywords: (body.keywords ?? []).map((k) => k.toLowerCase().trim()).filter(Boolean),
    })
    .returning()

  return Response.json({ category: row }, { status: 201 })
}
