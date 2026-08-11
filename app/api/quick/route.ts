import { userFromQuickToken } from '@/lib/auth'
import { createEntry, EntryError } from '@/lib/entries'
import { formatAmount } from '@/lib/format'
import { callTelegram } from '@/lib/telegram'
import { buildTxCard } from '@/lib/tx-card'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * One-shot entry point for the iOS Shortcut.
 * Auth is the opaque `quickToken` — no Telegram session involved.
 * Accepts either JSON body or query params so Shortcuts can use whichever is easier.
 */
async function handle(req: Request) {
  const url = new URL(req.url)
  const body: Record<string, unknown> =
    req.method === 'POST'
      ? await req.json().catch(() => ({}))
      : {}

  const pick = (key: string) =>
    (body[key] as string | number | undefined) ?? url.searchParams.get(key) ?? undefined

  const token =
    (pick('token') as string | undefined) ??
    req.headers.get('x-calcase-token') ??
    undefined

  const user = await userFromQuickToken(token ?? null)
  if (!user) return Response.json({ ok: false, error: 'Неверный токен' }, { status: 401 })

  try {
    const row = await createEntry(user, {
      amount: pick('amount') as string | undefined,
      note: pick('note') as string | undefined,
      text: (pick('text') ?? pick('note')) as string | undefined,
      kind: (pick('kind') as 'expense' | 'income' | undefined) ?? null,
      source: 'shortcut',
    })

    const signed = row.kind === 'income' ? Number(row.amount) : -Number(row.amount)
    // Short line for the Shortcut notification; the chat gets the full card.
    const message = `${row.category?.emoji ?? '🧾'} ${row.note || row.category?.name || 'Запись'} · ${formatAmount(signed, row.currency, { signed: true })}`

    // Awaited on purpose: a floating promise can be frozen with the function.
    await notifyTelegram(user.tgId, buildTxCard(row, user.timezone))

    return Response.json({
      ok: true,
      message,
      transaction: {
        id: row.id,
        kind: row.kind,
        amount: Number(row.amount),
        currency: row.currency,
        note: row.note,
        category: row.category?.name ?? null,
        occurredAt: row.occurredAt,
      },
    })
  } catch (err) {
    if (err instanceof EntryError) {
      return Response.json({ ok: false, error: err.message }, { status: 400 })
    }
    throw err
  }
}

/** Best-effort confirmation card in the chat; never blocks the Shortcut response. */
async function notifyTelegram(chatId: number, card: ReturnType<typeof buildTxCard>) {
  try {
    await callTelegram('sendMessage', { chat_id: chatId, ...card })
  } catch {
    // A missing bot token or a blocked chat must not fail the entry.
  }
}

export const POST = handle
export const GET = handle
