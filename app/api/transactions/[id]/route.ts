import { and, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categories, transactions } from '@/lib/db/schema'
import { unauthorized, userFromRequest } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Params) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const id = Number((await params).id)
  if (!Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 })

  const body = (await req.json()) as {
    amount?: number | string
    note?: string | null
    categoryId?: number | null
    kind?: 'expense' | 'income'
    occurredAt?: string
  }

  const patch: Record<string, unknown> = {}

  if (body.amount != null) {
    const amount = Number(String(body.amount).replace(/\s/g, '').replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0) {
      return Response.json({ error: 'Некорректная сумма' }, { status: 400 })
    }
    patch.amount = amount.toFixed(2)
  }
  if (body.note !== undefined) patch.note = body.note?.trim() || null
  if (body.kind && ['expense', 'income'].includes(body.kind)) patch.kind = body.kind
  if (body.occurredAt) {
    const at = new Date(body.occurredAt)
    if (Number.isNaN(at.getTime())) return Response.json({ error: 'Некорректная дата' }, { status: 400 })
    patch.occurredAt = at
  }
  if (body.categoryId !== undefined) {
    if (body.categoryId === null) {
      patch.categoryId = null
    } else {
      const owned = await getDb()
        .select({ id: categories.id })
        .from(categories)
        .where(and(eq(categories.id, body.categoryId), eq(categories.userId, user.id)))
        .limit(1)
      if (!owned[0]) return Response.json({ error: 'Категория не найдена' }, { status: 400 })
      patch.categoryId = body.categoryId
    }
  }

  if (!Object.keys(patch).length) return Response.json({ ok: true })

  const [row] = await getDb()
    .update(transactions)
    .set(patch)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .returning()

  if (!row) return Response.json({ error: 'not found' }, { status: 404 })
  return Response.json({ transaction: row })
}

export async function DELETE(req: Request, { params }: Params) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const id = Number((await params).id)
  if (!Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 })

  const [row] = await getDb()
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .returning({ id: transactions.id })

  if (!row) return Response.json({ error: 'not found' }, { status: 404 })
  return Response.json({ ok: true })
}
