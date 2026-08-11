export type Period = 'day' | 'week' | 'month' | 'year'

/** Milliseconds to add to a UTC instant to get wall-clock time in `tz`. */
function offsetMs(instant: Date, tz: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>

  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour) % 24,
    Number(parts.minute),
    Number(parts.second),
  )
  return asUtc - instant.getTime()
}

/** Wall-clock date/time in `tz` expressed as plain numbers. */
export function zonedParts(instant: Date, tz: string) {
  const shifted = new Date(instant.getTime() + offsetMs(instant, tz))
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(), // 0 = Sunday
  }
}

/** The UTC instant matching midnight-based wall clock in `tz`. */
export function zonedToUtc(
  y: number,
  m: number,
  d: number,
  tz: string,
  h = 0,
  min = 0,
): Date {
  const wall = Date.UTC(y, m - 1, d, h, min)
  let inst = wall - offsetMs(new Date(wall), tz)
  inst = wall - offsetMs(new Date(inst), tz)
  return new Date(inst)
}

/** `[from, to)` bounds for a period containing `anchor`, plus a human label. */
export function periodRange(period: Period, anchor: Date, tz: string) {
  const { year, month, day, weekday } = zonedParts(anchor, tz)

  if (period === 'day') {
    const from = zonedToUtc(year, month, day, tz)
    return { from, to: addDays(from, 1, tz), label: labelFor('day', anchor, tz) }
  }
  if (period === 'week') {
    const backToMonday = (weekday + 6) % 7
    const from = addDays(zonedToUtc(year, month, day, tz), -backToMonday, tz)
    return { from, to: addDays(from, 7, tz), label: labelFor('week', anchor, tz) }
  }
  if (period === 'month') {
    const from = zonedToUtc(year, month, 1, tz)
    const to = month === 12 ? zonedToUtc(year + 1, 1, 1, tz) : zonedToUtc(year, month + 1, 1, tz)
    return { from, to, label: labelFor('month', anchor, tz) }
  }
  const from = zonedToUtc(year, 1, 1, tz)
  return { from, to: zonedToUtc(year + 1, 1, 1, tz), label: String(year) }
}

/** Adds whole calendar days while staying on a wall-clock midnight. */
export function addDays(instant: Date, days: number, tz: string): Date {
  const p = zonedParts(instant, tz)
  return zonedToUtc(p.year, p.month, p.day + days, tz)
}

/** Steps an anchor date one period forward or back. */
export function shiftAnchor(period: Period, anchor: Date, dir: 1 | -1, tz: string): Date {
  const p = zonedParts(anchor, tz)
  if (period === 'day') return zonedToUtc(p.year, p.month, p.day + dir, tz)
  if (period === 'week') return zonedToUtc(p.year, p.month, p.day + 7 * dir, tz)
  if (period === 'month') return zonedToUtc(p.year, p.month + dir, 1, tz)
  return zonedToUtc(p.year + dir, 1, 1, tz)
}

const MONTHS_GEN = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
]
const MONTHS_NOM = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
]

function labelFor(period: Period, anchor: Date, tz: string): string {
  const now = zonedParts(new Date(), tz)
  const p = zonedParts(anchor, tz)

  if (period === 'day') {
    const isToday = p.year === now.year && p.month === now.month && p.day === now.day
    if (isToday) return 'Сегодня'
    const yesterday = zonedParts(zonedToUtc(now.year, now.month, now.day - 1, tz), tz)
    if (p.year === yesterday.year && p.month === yesterday.month && p.day === yesterday.day) {
      return 'Вчера'
    }
    return `${p.day} ${MONTHS_GEN[p.month - 1]}`
  }
  if (period === 'week') {
    const { from } = periodRange('week', anchor, tz)
    const a = zonedParts(from, tz)
    const b = zonedParts(addDays(from, 6, tz), tz)
    return a.month === b.month
      ? `${a.day}–${b.day} ${MONTHS_GEN[a.month - 1]}`
      : `${a.day} ${MONTHS_GEN[a.month - 1]} – ${b.day} ${MONTHS_GEN[b.month - 1]}`
  }
  return `${MONTHS_NOM[p.month - 1]} ${p.year}`
}

/** Section header used in the records list, e.g. "5 АВГУСТА". */
export function dayHeading(instant: Date, tz: string): string {
  const p = zonedParts(instant, tz)
  return `${p.day} ${MONTHS_GEN[p.month - 1]}`.toUpperCase()
}

/** Stable per-day key in the user's timezone. */
export function dayKey(instant: Date, tz: string): string {
  const p = zonedParts(instant, tz)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}
