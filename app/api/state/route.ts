import { asc, eq, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db'
import { accounts, categories, transactions, users } from '@/lib/db/schema'
import { authenticate, unauthorized, userFromRequest } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Русские подписи к причинам отказа — это первый экран, который видит пользователь. */
const REASONS: Record<string, string> = {
  no_bot_token: 'На сервере не задан токен бота',
  no_init_data: 'Откройте приложение через бота @calcase_bot',
  no_hash: 'Telegram прислал данные без подписи',
  bad_signature: 'Подпись Telegram не совпала — проверьте токен бота',
  expired: 'Сессия устарела, закройте и откройте приложение заново',
  no_user: 'Telegram не передал профиль пользователя',
}

export async function GET(req: Request) {
  const auth = await authenticate(req)
  if (!auth.ok) {
    return Response.json(
      { error: REASONS[auth.reason] ?? 'unauthorized', reason: auth.reason },
      { status: 401 },
    )
  }
  const user = auth.user

  const db = getDb()
  const [accountRows, categoryRows, txCount] = await Promise.all([
    db.select().from(accounts).where(eq(accounts.userId, user.id)).orderBy(asc(accounts.id)),
    db
      .select()
      .from(categories)
      .where(eq(categories.userId, user.id))
      .orderBy(asc(categories.sort), asc(categories.id)),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(transactions)
      .where(eq(transactions.userId, user.id)),
  ])

  return Response.json({
    user: {
      id: user.id,
      firstName: user.firstName,
      currency: user.currency,
      timezone: user.timezone,
      theme: user.theme,
      quickToken: user.quickToken,
    },
    accounts: accountRows,
    categories: categoryRows,
    hasTransactions: (txCount[0]?.n ?? 0) > 0,
    install: {
      shortcutUrl: process.env.SHORTCUT_ICLOUD_URL ?? null,
      videoUrl: process.env.SHORTCUT_VIDEO_URL ?? null,
    },
  })
}

export async function PATCH(req: Request) {
  const user = await userFromRequest(req)
  if (!user) return unauthorized()

  const body = (await req.json()) as {
    theme?: string
    timezone?: string
    currency?: string
  }

  const patch: Record<string, string> = {}
  if (body.theme && ['system', 'light', 'dark'].includes(body.theme)) patch.theme = body.theme
  if (body.timezone && Intl.supportedValuesOf('timeZone').includes(body.timezone)) {
    patch.timezone = body.timezone
  }
  if (body.currency && /^[A-Z]{3}$/.test(body.currency)) patch.currency = body.currency

  if (!Object.keys(patch).length) return Response.json({ ok: true })

  const [updated] = await getDb()
    .update(users)
    .set(patch)
    .where(eq(users.id, user.id))
    .returning()

  return Response.json({ ok: true, user: { ...updated, quickToken: updated.quickToken } })
}
