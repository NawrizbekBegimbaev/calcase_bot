import { userFromQuickToken } from '@/lib/auth'
import { createEntry, EntryError } from '@/lib/entries'
import { callTelegram } from '@/lib/telegram'
import { buildTxCard } from '@/lib/tx-card'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Compatibility endpoint for shortcuts built against the `/api/ingest/*` shape:
 * auth via `X-API-Key`, body `{text, amount}`, and a response the shortcut reads
 * as `status` / `code`. Success is silent on the phone — the confirmation card
 * arrives in Telegram instead.
 *
 * Always answers 200 so Shortcuts parses the body rather than failing the request.
 */
export async function POST(req: Request) {
  const key = req.headers.get('x-api-key')?.trim() ?? null
  const user = await userFromQuickToken(key)

  if (!user) {
    return Response.json({ status: 'rejected', code: 'authentication_error' })
  }

  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    // Fall through to the empty-input error below.
  }

  const raw = typeof body.text === 'string' ? body.text : ''
  const amount = body.amount === '' || body.amount == null ? null : body.amount

  try {
    const row = await createEntry(user, {
      amount: amount as string | number | null,
      note: amount != null ? raw : null,
      text: raw,
      source: 'shortcut',
    })

    try {
      await callTelegram('sendMessage', {
        chat_id: user.tgId,
        ...buildTxCard(row, user.timezone),
      })
    } catch {
      // A blocked chat must not fail the entry itself.
    }

    return Response.json({
      status: 'accepted',
      message: row.note || row.category?.name || 'Запись',
      transaction: { id: row.id, amount: Number(row.amount), kind: row.kind },
    })
  } catch (err) {
    return Response.json({
      status: 'rejected',
      code: 'invalid_input',
      message: err instanceof EntryError ? err.message : 'Не удалось записать',
    })
  }
}
