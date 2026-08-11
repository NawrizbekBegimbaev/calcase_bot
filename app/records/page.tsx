'use client'

import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { AddSheet } from '@/components/add-sheet'
import { apiFetch, useApp } from '@/components/tg-provider'
import { Button, Card, Empty, Spinner } from '@/components/ui'
import { formatAmount } from '@/lib/format'
import { dayHeading, dayKey } from '@/lib/time'

type Row = {
  id: number
  kind: 'expense' | 'income'
  amount: string
  currency: string
  note: string | null
  source: string
  occurredAt: string
  categoryId: number | null
  categoryName: string | null
  categoryEmoji: string | null
}

export default function RecordsPage() {
  const { state, loading, error, accountId } = useApp()
  const [sheet, setSheet] = useState<{ open: boolean; editing: Row | null }>({
    open: false,
    editing: null,
  })
  // The bot's «Изменить» button deep-links here as /records?tx=<id>.
  const [deepLinkId, setDeepLinkId] = useState<number | null>(() => {
    if (typeof window === 'undefined') return null
    const id = Number(new URLSearchParams(window.location.search).get('tx'))
    return Number.isInteger(id) && id > 0 ? id : null
  })

  const tz = state?.user.timezone ?? 'Asia/Tashkent'

  const key = useMemo(() => {
    if (!state) return null
    const qs = new URLSearchParams({ limit: '300' })
    if (accountId) qs.set('accountId', String(accountId))
    return `/api/transactions?${qs}`
  }, [state, accountId])

  const { data, mutate: reload } = useSWR<{ transactions: Row[] }>(key, apiFetch, {
    keepPreviousData: true,
  })
  const rows = data?.transactions ?? null

  const groups = useMemo(() => {
    const map = new Map<string, { heading: string; total: number; items: Row[] }>()
    for (const row of rows ?? []) {
      const at = new Date(row.occurredAt)
      const key = dayKey(at, tz)
      if (!map.has(key)) map.set(key, { heading: dayHeading(at, tz), total: 0, items: [] })
      const group = map.get(key)!
      group.items.push(row)
      group.total += row.kind === 'income' ? Number(row.amount) : -Number(row.amount)
    }
    return [...map.values()]
  }, [rows, tz])

  // `undefined` = sheet closed, `null` = new record, Row = editing that record.
  const deepLinked = deepLinkId != null ? rows?.find((r) => r.id === deepLinkId) : undefined
  const sheetRow = sheet.open ? sheet.editing : (deepLinked ?? undefined)

  if (loading || (!rows && !error)) return <Spinner />
  if (error || !state) {
    return (
      <div className="px-4 pt-10">
        <Empty title="Не удалось загрузить" hint={error ?? undefined} />
      </div>
    )
  }

  return (
    <div className="px-4 pt-4">
      {groups.length === 0 ? (
        <Card className="mt-4">
          <Empty
            title="Записей пока нет"
            hint="Добавь первую трату — она появится здесь."
            action={
              <Button className="w-full" onClick={() => setSheet({ open: true, editing: null })}>
                Добавить запись
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => (
            <Card key={group.heading} className="overflow-hidden">
              <div className="text-muted flex items-center justify-between px-4 pt-3 pb-1 text-[12px] font-medium">
                <span>{group.heading}</span>
                <span className="tnum">
                  {formatAmount(group.total, state.user.currency, { signed: true })}
                </span>
              </div>
              <ul>
                {group.items.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSheet({ open: true, editing: row })}
                      className="border-line flex w-full items-center gap-3 border-b px-4 py-3 text-left last:border-b-0 active:opacity-70"
                    >
                      <span className="bg-surface-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[17px]">
                        {row.categoryEmoji ?? '🧾'}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px]">
                          {row.note || row.categoryName || 'Запись'}
                        </span>
                        {row.note && row.categoryName && (
                          <span className="text-muted block truncate text-[12px]">
                            {row.categoryName}
                            {row.source !== 'app' && ` · ${sourceLabel(row.source)}`}
                          </span>
                        )}
                      </span>
                      <span
                        className={`tnum shrink-0 text-[15px] font-semibold ${
                          row.kind === 'income' ? 'text-success' : ''
                        }`}
                      >
                        {formatAmount(
                          row.kind === 'income' ? Number(row.amount) : -Number(row.amount),
                          row.currency,
                          { signed: true },
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <Button className="mt-3 w-full" onClick={() => setSheet({ open: true, editing: null })}>
        + Новая запись
      </Button>

      {sheetRow !== undefined && (
        <AddSheet
          onClose={() => {
            setSheet({ open: false, editing: null })
            setDeepLinkId(null)
          }}
          onSaved={reload}
          editing={
            sheetRow
              ? {
                  id: sheetRow.id,
                  kind: sheetRow.kind,
                  amount: Number(sheetRow.amount),
                  note: sheetRow.note,
                  categoryId: sheetRow.categoryId,
                }
              : null
          }
        />
      )}
    </div>
  )
}

function sourceLabel(source: string) {
  if (source === 'shortcut') return 'шорткат'
  if (source === 'bot') return 'бот'
  return source
}
