export type SeedCategory = {
  name: string
  emoji: string
  kind: 'expense' | 'income'
  isSystem?: boolean
  keywords: string[]
}

export const DEFAULT_CATEGORIES: SeedCategory[] = [
  {
    name: 'Продукты',
    emoji: '🛒',
    kind: 'expense',
    keywords: [
      'продукт', 'магазин', 'супермаркет', 'корзинка', 'макро', 'хавас', 'havas',
      'korzinka', 'makro', 'бакалея', 'молоко', 'хлеб', 'вода', 'фрукты', 'овощи',
    ],
  },
  {
    name: 'Кафе и рестораны',
    emoji: '🍽️',
    kind: 'expense',
    keywords: [
      'кафе', 'ресторан', 'обед', 'ужин', 'завтрак', 'кофе', 'чай', 'бар', 'пицца',
      'бургер', 'шаурма', 'плов', 'самса', 'лагман', 'доставка еды', 'перекус', 'столовая',
    ],
  },
  {
    name: 'Транспорт',
    emoji: '🚕',
    kind: 'expense',
    keywords: [
      'такси', 'яндекс такси', 'yandex go', 'мой такси', 'автобус', 'метро', 'бензин',
      'заправка', 'топливо', 'парковка', 'проезд', 'каршеринг', 'билет на автобус',
    ],
  },
  {
    name: 'Жильё и счета',
    emoji: '🏠',
    kind: 'expense',
    keywords: [
      'аренда', 'квартира', 'коммуналка', 'свет', 'газ', 'вода счет', 'интернет',
      'связь', 'мобильный', 'телефон', 'ucell', 'beeline', 'uzmobile', 'humans', 'счет',
    ],
  },
  {
    name: 'Покупки',
    emoji: '🛍️',
    kind: 'expense',
    keywords: [
      'покупки', 'одежда', 'обувь', 'техника', 'электроника', 'мебель', 'косметика',
      'бытовая химия', 'маркет', 'wildberries', 'uzum', 'ozon',
    ],
  },
  {
    name: 'Здоровье',
    emoji: '💊',
    kind: 'expense',
    keywords: [
      'аптека', 'лекарств', 'врач', 'клиника', 'анализы', 'стоматолог', 'больница',
      'здоровье', 'массаж', 'спортзал', 'фитнес', 'зал',
    ],
  },
  {
    name: 'Развлечения',
    emoji: '🎬',
    kind: 'expense',
    keywords: [
      'кино', 'подписка', 'netflix', 'spotify', 'яндекс подписка', 'плюс', 'игра',
      'steam', 'концерт', 'клуб', 'развлечения', 'youtube premium',
    ],
  },
  {
    name: 'Путешествия',
    emoji: '✈️',
    kind: 'expense',
    keywords: ['билет', 'самолет', 'поезд', 'отель', 'гостиница', 'виза', 'путешествие', 'тур'],
  },
  {
    name: 'Подарки',
    emoji: '🎁',
    kind: 'expense',
    keywords: ['подарок', 'подарки', 'цветы', 'день рождения', 'свадьба', 'той'],
  },
  {
    name: 'Образование',
    emoji: '📚',
    kind: 'expense',
    keywords: ['курс', 'книга', 'учеба', 'обучение', 'репетитор', 'школа', 'университет'],
  },
  { name: 'Другое', emoji: '🧾', kind: 'expense', isSystem: true, keywords: [] },

  { name: 'Зарплата', emoji: '💰', kind: 'income', keywords: ['зарплата', 'зп', 'оклад', 'аванс'] },
  { name: 'Фриланс', emoji: '💻', kind: 'income', keywords: ['фриланс', 'проект', 'заказ', 'клиент'] },
  { name: 'Подарок', emoji: '🎁', kind: 'income', keywords: ['подарили', 'подарок'] },
  { name: 'Проценты', emoji: '📈', kind: 'income', keywords: ['проценты', 'кэшбэк', 'вклад', 'депозит'] },
  { name: 'Другое', emoji: '🧾', kind: 'income', isSystem: true, keywords: [] },
]

type Matchable = { id: number; name: string; kind: string; keywords: string[]; isSystem: boolean }

/**
 * Picks the best category for free text: longest keyword hit wins, then a
 * whole-word match on the category name, then the system "Другое" fallback.
 */
export function guessCategory<T extends Matchable>(
  note: string,
  kind: 'expense' | 'income',
  categories: T[],
): T | null {
  const text = note.toLowerCase().trim()
  const pool = categories.filter((c) => c.kind === kind)
  if (!pool.length) return null

  let best: { cat: T; score: number } | null = null
  for (const cat of pool) {
    for (const kw of cat.keywords) {
      if (kw && text.includes(kw.toLowerCase()) && (!best || kw.length > best.score)) {
        best = { cat, score: kw.length }
      }
    }
    const name = cat.name.toLowerCase()
    if (!cat.isSystem && text.includes(name) && (!best || name.length > best.score)) {
      best = { cat, score: name.length }
    }
  }

  return best?.cat ?? pool.find((c) => c.isSystem) ?? pool[pool.length - 1]
}

const INCOME_MARKERS = ['доход', 'зарплата', 'зп', 'аванс', 'получил', 'пришло', '+']

/** True when the text explicitly marks the entry as income. */
export function looksLikeIncome(note: string): boolean {
  const text = note.toLowerCase()
  return INCOME_MARKERS.some((m) =>
    m === '+' ? text.trimStart().startsWith('+') : new RegExp(`(^|\\W)${m}`, 'i').test(text),
  )
}

/**
 * Parses "такси 11к", "11 000 обед", "50000" into an amount and a note.
 * Supports `к`/`k`/`тыс` multipliers and both comma and dot decimals.
 */
export function parseEntry(raw: string): { amount: number | null; note: string } {
  const text = raw.trim()
  const re = /(\d[\d\s.,]*)\s*(к|k|тыс|тысяч[аи]?)?/gi

  let amount: number | null = null
  let consumed: [number, number] | null = null

  for (const m of text.matchAll(re)) {
    const digits = m[1].replace(/\s/g, '')
    // Treat "1.234,56" and "1,234.56" alike: last separator is the decimal one.
    const normalized = digits.replace(/[.,](?=.*[.,])/g, '').replace(',', '.')
    const value = Number(normalized)
    if (!Number.isFinite(value) || value <= 0) continue
    amount = m[2] ? value * 1000 : value
    consumed = [m.index ?? 0, (m.index ?? 0) + m[0].length]
    break
  }

  const note = consumed
    ? (text.slice(0, consumed[0]) + ' ' + text.slice(consumed[1])).replace(/\s+/g, ' ').trim()
    : text

  return { amount, note }
}
