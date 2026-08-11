import crypto from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { getDb } from './db'
import { accounts, categories, users, type User } from './db/schema'
import { DEFAULT_CATEGORIES } from './categories'
import { verifyInitDataDetailed, type TgUser } from './telegram'

export const DEFAULT_CURRENCY = 'UZS'
export const DEFAULT_TZ = 'Asia/Tashkent'

/** Finds or creates the user plus their default account and category set. */
export async function ensureUser(tg: TgUser): Promise<User> {
  const db = getDb()

  const existing = await db.select().from(users).where(eq(users.tgId, tg.id)).limit(1)
  if (existing[0]) return existing[0]

  const [user] = await db
    .insert(users)
    .values({
      tgId: tg.id,
      firstName: tg.first_name ?? null,
      username: tg.username ?? null,
      currency: DEFAULT_CURRENCY,
      timezone: DEFAULT_TZ,
      quickToken: crypto.randomUUID().replace(/-/g, ''),
    })
    .onConflictDoNothing({ target: users.tgId })
    .returning()

  // Lost the race with a concurrent request — the other one seeded everything.
  if (!user) {
    const row = await db.select().from(users).where(eq(users.tgId, tg.id)).limit(1)
    return row[0]
  }

  await db.insert(accounts).values({
    userId: user.id,
    name: 'Основной',
    emoji: '🏠',
    currency: user.currency,
    isDefault: true,
  })

  await db.insert(categories).values(
    DEFAULT_CATEGORIES.map((c, i) => ({
      userId: user.id,
      name: c.name,
      emoji: c.emoji,
      kind: c.kind,
      isSystem: c.isSystem ?? false,
      sort: i,
      keywords: c.keywords,
    })),
  )

  return user
}

export type AuthResult = { ok: true; user: User } | { ok: false; reason: string }

/**
 * Authenticates a Mini App request from its `Authorization: tma <initData>` header,
 * reporting *why* it failed so the client can show something actionable.
 */
export async function authenticate(req: Request): Promise<AuthResult> {
  const header = req.headers.get('authorization') ?? ''
  const initData = header.startsWith('tma ') ? header.slice(4) : null

  if (!initData) {
    // Local development happens outside Telegram, where there is no initData.
    const devId = process.env.DEV_TG_ID
    if (devId && process.env.NODE_ENV !== 'production') {
      return { ok: true, user: await ensureUser({ id: Number(devId), first_name: 'Dev' }) }
    }
    return { ok: false, reason: 'no_init_data' }
  }

  const result = verifyInitDataDetailed(initData)
  if (!result.ok) return { ok: false, reason: result.reason }

  return { ok: true, user: await ensureUser(result.user) }
}

/** Authenticates a Mini App request from its `Authorization: tma <initData>` header. */
export async function userFromRequest(req: Request): Promise<User | null> {
  const result = await authenticate(req)
  return result.ok ? result.user : null
}

/** Authenticates an iOS Shortcut request from its opaque quick token. */
export async function userFromQuickToken(token: string | null): Promise<User | null> {
  if (!token || token.length < 16) return null
  const rows = await getDb().select().from(users).where(eq(users.quickToken, token)).limit(1)
  return rows[0] ?? null
}

export async function defaultAccountId(userId: number): Promise<number> {
  const db = getDb()
  const rows = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.isDefault, true)))
    .limit(1)
  if (rows[0]) return rows[0].id

  const any = await db.select().from(accounts).where(eq(accounts.userId, userId)).limit(1)
  if (any[0]) return any[0].id

  const [created] = await db
    .insert(accounts)
    .values({ userId, name: 'Основной', emoji: '🏠', isDefault: true })
    .returning()
  return created.id
}

export function unauthorized() {
  return Response.json({ error: 'unauthorized' }, { status: 401 })
}
