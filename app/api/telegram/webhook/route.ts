import { and, eq } from 'drizzle-orm'
import { ensureUser } from '@/lib/auth'
import { getDb } from '@/lib/db'
import { transactions, users } from '@/lib/db/schema'
import { createEntry, EntryError } from '@/lib/entries'
import { callTelegram, type TgUser } from '@/lib/telegram'
import { buildTxCard } from '@/lib/tx-card'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

type Update = {
  message?: {
    chat: { id: number }
    from?: TgUser
    text?: string
  }
  callback_query?: {
    id: string
    from: TgUser
    data?: string
    message?: { chat: { id: number }; message_id: number }
  }
}

export async function POST(req: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET
  if (secret && req.headers.get('x-telegram-bot-api-secret-token') !== secret) {
    return new Response('forbidden', { status: 403 })
  }

  const update = (await req.json()) as Update

  if (update.callback_query) return handleCallback(update.callback_query)
  if (update.message?.from && update.message.text) return handleMessage(update.message)

  return Response.json({ ok: true })
}

async function handleMessage(message: NonNullable<Update['message']>) {
  const chatId = message.chat.id
  const text = message.text!.trim()
  const user = await ensureUser(message.from!)
  const appUrl = process.env.NEXT_PUBLIC_APP_URL

  if (text.startsWith('/start') || text.startsWith('/app')) {
    const keyboard = appUrl
      ? [
          [{ text: '💼 Открыть Calcase', web_app: { url: appUrl } }],
          [{ text: '⚡️ Быстрый ввод в одно касание', web_app: { url: `${appUrl}/quick` } }],
        ]
      : undefined

    await callTelegram('sendMessage', {
      chat_id: chatId,
      text:
        `<b>Calcase — учёт трат.</b>\n\n` +
        'Самый быстрый способ — прислать сюда строку вроде «такси 11000»: ' +
        'сумму и категорию я разберу сам.\n\n' +
        'А если у тебя iPhone — настрой быструю команду, и записывать можно будет ' +
        'вообще не открывая Telegram.',
      parse_mode: 'HTML',
      reply_markup: keyboard ? { inline_keyboard: keyboard } : undefined,
    })
    return Response.json({ ok: true })
  }

  if (text.startsWith('/shortcut') || text.startsWith('/команда')) {
    const icloudText = process.env.SHORTCUT_ICLOUD_URL
    const icloudVoice = process.env.SHORTCUT_ICLOUD_URL_VOICE

    if (icloudText) {
      // Published iCloud build: signed by Apple, installs in one tap, asks for the
      // token on import — so the token travels in the message, not in the file.
      const buttons = [[{ text: '⌨️ Установить — текстом', url: icloudText }]]
      if (icloudVoice) buttons.push([{ text: '🎙 Установить — голосом', url: icloudVoice }])

      await callTelegram('sendMessage', {
        chat_id: chatId,
        text:
          '📲 <b>Быстрая команда для iPhone</b>\n\n' +
          'Нажми кнопку, при установке команда попросит токен — вставь этот:\n\n' +
          `<code>${user.quickToken}</code>\n\n` +
          'Дальше запись трат в одно движение: команду можно повесить на экран «Домой», ' +
          'в виджет или на постукивание по крышке.',
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: buttons },
      })
      return Response.json({ ok: true })
    }

    await callTelegram('sendMessage', {
      chat_id: chatId,
      text:
        '📲 <b>Быстрая команда для iPhone</b>\n\n' +
        'Токен уже вшит внутрь — вставлять ничего не нужно. ' +
        'Открой ссылку на iPhone и нажми «Добавить в Быстрые команды».',
      parse_mode: 'HTML',
      reply_markup: appUrl
        ? {
            inline_keyboard: [
              [
                {
                  text: '📲 Скачать быструю команду',
                  url: `${appUrl}/shortcut?token=${encodeURIComponent(user.quickToken)}`,
                },
              ],
            ],
          }
        : undefined,
    })
    return Response.json({ ok: true })
  }

  if (text.startsWith('/token')) {
    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: `Токен для быстрого ввода:\n\n<code>${user.quickToken}</code>\n\nНикому его не показывай — он даёт доступ к записям.`,
      parse_mode: 'HTML',
    })
    return Response.json({ ok: true })
  }

  if (text.startsWith('/')) return Response.json({ ok: true })

  try {
    const row = await createEntry(user, { text, source: 'bot' })
    await callTelegram('sendMessage', { chat_id: chatId, ...buildTxCard(row, user.timezone) })
  } catch (err) {
    await callTelegram('sendMessage', {
      chat_id: chatId,
      text: err instanceof EntryError ? err.message : 'Не получилось записать. Попробуй ещё раз.',
    })
  }

  return Response.json({ ok: true })
}

async function handleCallback(query: NonNullable<Update['callback_query']>) {
  const answer = (text: string) =>
    callTelegram('answerCallbackQuery', { callback_query_id: query.id, text })

  const match = /^del:(\d+)$/.exec(query.data ?? '')
  if (!match) {
    await answer('Неизвестная команда')
    return Response.json({ ok: true })
  }

  const db = getDb()
  const owner = await db
    .select()
    .from(users)
    .where(eq(users.tgId, query.from.id))
    .limit(1)

  if (!owner[0]) {
    await answer('Запись не найдена')
    return Response.json({ ok: true })
  }

  const [deleted] = await db
    .delete(transactions)
    .where(
      and(eq(transactions.id, Number(match[1])), eq(transactions.userId, owner[0].id)),
    )
    .returning({ id: transactions.id })

  await answer(deleted ? 'Удалено' : 'Запись уже удалена')

  if (query.message) {
    await callTelegram('editMessageText', {
      chat_id: query.message.chat.id,
      message_id: query.message.message_id,
      text: '🗑 Запись удалена',
    })
  }

  return Response.json({ ok: true })
}
