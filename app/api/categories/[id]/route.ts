import { and, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { categories } from '@/lib/db/schema'
import { unauthorized, userFromRequest } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function PATCH(req: Request, { params }: Params) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const id = Number((await params).id)
  if (!Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 })

  const body = (await req.json()) as { name?: string; emoji?: string; keywords?: string[] }
  const patch: Record<string, unknown> = {}
  if (body.name?.trim()) patch.name = body.name.trim()
  if (body.emoji?.trim()) patch.emoji = body.emoji.trim()
  if (body.keywords) {
    patch.keywords = body.keywords.map((k) => k.toLowerCase().trim()).filter(Boolean)
  }
  if (!Object.keys(patch).length) return Response.json({ ok: true })

  const [row] = await getDb()
    .update(categories)
    .set(patch)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)))
    .returning()

  if (!row) return Response.json({ error: 'not found' }, { status: 404 })
  return Response.json({ category: row })
}

export async function DELETE(req: Request, { params }: Params) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const id = Number((await params).id)
  if (!Number.isInteger(id)) return Response.json({ error: 'bad id' }, { status: 400 })

  const db = getDb()
  const rows = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)))
    .limit(1)

  if (!rows[0]) return Response.json({ error: 'not found' }, { status: 404 })
  if (rows[0].isSystem) {
    return Response.json({ error: 'Системную категорию удалить нельзя' }, { status: 400 })
  }

  // Transactions keep their history — the FK nulls the link out.
  await db.delete(categories).where(eq(categories.id, id))
  return Response.json({ ok: true })
}
