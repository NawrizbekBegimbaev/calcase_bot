import { eq } from 'drizzle-orm'
import { getDb } from './db'
import { categories, transactions, type User } from './db/schema'
import { guessCategory, looksLikeIncome, parseEntry } from './categories'
import { defaultAccountId } from './auth'

export type EntryInput = {
  /** Amount as typed. When absent, `text` is parsed for it. */
  amount?: number | string | null
  note?: string | null
  /** Free-form line like "такси 11к" — used when `amount` is missing. */
  text?: string | null
  kind?: 'expense' | 'income' | null
  categoryId?: number | null
  accountId?: number | null
  occurredAt?: string | Date | null
  source?: 'app' | 'shortcut' | 'bot'
}

export class EntryError extends Error {}

/**
 * Normalises loose input from the app, the Shortcut, or the bot into one row.
 * Infers kind and category when the caller did not pin them down.
 */
export async function createEntry(user: User, input: EntryInput) {
  const db = getDb()

  const rawText = (input.text ?? '').trim()
  const parsed = rawText ? parseEntry(rawText) : { amount: null, note: '' }

  const amount =
    input.amount != null && input.amount !== ''
      ? Number(String(input.amount).replace(/\s/g, '').replace(',', '.'))
      : parsed.amount

  if (amount == null || !Number.isFinite(amount) || amount <= 0) {
    throw new EntryError('Не удалось распознать сумму')
  }

  const note = (input.note ?? parsed.note ?? '').trim()

  const kind: 'expense' | 'income' =
    input.kind ?? (looksLikeIncome(`${note} ${rawText}`) ? 'income' : 'expense')

  const userCategories = await db
    .select()
    .from(categories)
    .where(eq(categories.userId, user.id))

  let categoryId = input.categoryId ?? null
  if (categoryId != null) {
    const owned = userCategories.some((c) => c.id === categoryId)
    if (!owned) throw new EntryError('Категория не найдена')
  } else {
    categoryId = guessCategory(note, kind, userCategories)?.id ?? null
  }

  const accountId = input.accountId ?? (await defaultAccountId(user.id))

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : new Date()
  if (Number.isNaN(occurredAt.getTime())) throw new EntryError('Некорректная дата')

  const [row] = await db
    .insert(transactions)
    .values({
      userId: user.id,
      accountId,
      categoryId,
      kind,
      amount: amount.toFixed(2),
      currency: user.currency,
      note: note || null,
      source: input.source ?? 'app',
      occurredAt,
    })
    .returning()

  const category = userCategories.find((c) => c.id === row.categoryId) ?? null
  return { ...row, category }
}
