import { formatAmount } from './format'
import { zonedParts } from './time'

export type CardEntry = {
  id: number
  kind: string
  amount: string | number
  currency: string
  note: string | null
  occurredAt: Date | string
  category: { name: string; emoji: string } | null
}

function escapeHtml(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function formatDate(at: Date | string, tz: string) {
  const p = zonedParts(new Date(at), tz)
  return `${String(p.day).padStart(2, '0')}.${String(p.month).padStart(2, '0')}.${p.year}`
}

/** The confirmation card shown in chat after any entry, whatever created it. */
export function buildTxCard(entry: CardEntry, timezone: string) {
  const income = entry.kind === 'income'
  const signed = income ? Number(entry.amount) : -Number(entry.amount)
  const title = entry.note || entry.category?.name || 'Запись'

  const text = [
    `<b>${income ? 'Записал доход' : 'Записал трату'}</b>`,
    '',
    `<b>${escapeHtml(title)}</b>`,
    `Сумма: <b>${formatAmount(signed, entry.currency, { signed: true })}</b>`,
    `Категория: ${entry.category ? `${entry.category.emoji} ${escapeHtml(entry.category.name)}` : '🧾 Без категории'}`,
    `Дата: ${formatDate(entry.occurredAt, timezone)}`,
  ].join('\n')

  const appUrl = process.env.NEXT_PUBLIC_APP_URL
  const row: Record<string, unknown>[] = []
  if (appUrl) {
    row.push({
      text: '✏️ Изменить',
      web_app: { url: `${appUrl}/records?tx=${entry.id}` },
    })
  }
  row.push({ text: '🗑 Удалить', callback_data: `del:${entry.id}` })

  return {
    text,
    parse_mode: 'HTML' as const,
    reply_markup: { inline_keyboard: [row] },
  }
}
