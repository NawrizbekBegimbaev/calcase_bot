/** Minor units are meaningless for UZS-style currencies — hide them there. */
const NO_DECIMALS = new Set(['UZS', 'KZT', 'JPY', 'KRW', 'VND', 'IDR'])

export function formatAmount(value: number, currency: string, opts?: { signed?: boolean }) {
  const decimals = NO_DECIMALS.has(currency) ? 0 : 2
  const abs = Math.abs(value)
  const body = new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
    .format(abs)
    .replace(/ /g, ' ')

  const sign = opts?.signed ? (value < 0 ? '−' : value > 0 ? '+' : '') : ''
  return `${sign}${body} ${currency}`
}

export function formatCompact(value: number, currency: string) {
  const abs = Math.abs(value)
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.0', '')}M ${currency}`
  if (abs >= 10_000) return `${Math.round(value / 1000)}K ${currency}`
  return formatAmount(value, currency)
}
