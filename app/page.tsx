'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import useSWR from 'swr'
import { AddSheet } from '@/components/add-sheet'
import { colorFor, Donut } from '@/components/donut'
import { apiFetch, useApp } from '@/components/tg-provider'
import { Button, Card, Empty, Segmented, Spinner } from '@/components/ui'
import { formatAmount } from '@/lib/format'
import { shiftAnchor, type Period } from '@/lib/time'

type Summary = {
  label: string
  total: number
  balance: number
  byCategory: { categoryId: number | null; name: string; emoji: string; total: number; share: number }[]
}

export default function HomePage() {
  const { state, loading, error, accountId, setAccountId, haptic } = useApp()
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [period, setPeriod] = useState<Period>('day')
  const [anchor, setAnchor] = useState(() => new Date())
  const [adding, setAdding] = useState(false)

  const tz = state?.user.timezone ?? 'Asia/Tashkent'
  const currency = state?.user.currency ?? 'UZS'

  const key = useMemo(() => {
    if (!state) return null
    const qs = new URLSearchParams({ period, kind, anchor: anchor.toISOString() })
    if (accountId) qs.set('accountId', String(accountId))
    return `/api/summary?${qs}`
  }, [state, period, kind, anchor, accountId])

  const { data: summary, mutate: reload } = useSWR<Summary>(key, apiFetch, {
    keepPreviousData: true,
  })

  if (loading) return <Spinner />
  if (error || !state) {
    return (
      <div className="px-4 pt-10">
        <Empty title="Не удалось загрузить" hint={error ?? 'Откройте приложение через бота'} />
      </div>
    )
  }

  const account = state.accounts.find((a) => a.id === accountId) ?? state.accounts[0]

  return (
    <div className="px-4 pt-4">
      <div className="mb-4 flex items-start justify-between gap-3">
        <AccountSwitcher
          accounts={state.accounts}
          current={account?.id ?? null}
          onSelect={(id) => {
            haptic('light')
            setAccountId(id)
          }}
        />
        <div className="text-right">
          <p className="tnum text-[26px] leading-tight font-bold">
            {formatAmount(summary?.balance ?? 0, currency, { signed: true })}
          </p>
          <p className="text-muted text-[12px]">Баланс</p>
        </div>
      </div>

      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'Траты' },
          { value: 'income', label: 'Доходы' },
        ]}
      />

      <div className="mt-2">
        <Segmented
          size="sm"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'day', label: 'День' },
            { value: 'week', label: 'Неделя' },
            { value: 'month', label: 'Месяц' },
            { value: 'year', label: 'Год' },
          ]}
        />
      </div>

      <div className="my-3 flex items-center justify-center gap-6">
        <StepButton dir="prev" onClick={() => setAnchor((a) => shiftAnchor(period, a, -1, tz))} />
        <span className="min-w-32 text-center text-[15px] font-semibold">{summary?.label ?? '…'}</span>
        <StepButton dir="next" onClick={() => setAnchor((a) => shiftAnchor(period, a, 1, tz))} />
      </div>

      <Card className="flex items-center gap-5 p-5">
        <Donut
          segments={(summary?.byCategory ?? []).map((c, i) => ({
            value: c.total,
            color: colorFor(c.categoryId ?? c.name, i),
          }))}
          size={132}
          thickness={16}
        />
        <div className="min-w-0 flex-1">
          <p className="tnum text-[24px] leading-tight font-bold break-words">
            {formatAmount(summary?.total ?? 0, currency)}
          </p>
          <p className="text-muted text-[13px]">{kind === 'expense' ? 'Траты' : 'Доходы'}</p>
        </div>
      </Card>

      {summary && summary.byCategory.length > 0 ? (
        <Card className="mt-3 overflow-hidden">
          <ul>
            {summary.byCategory.map((c, i) => (
              <li
                key={`${c.categoryId}-${c.name}`}
                className="border-line flex items-center gap-3 border-b px-4 py-3 last:border-b-0"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: colorFor(c.categoryId ?? c.name, i) }}
                />
                <span className="text-[15px]">{c.emoji}</span>
                <span className="flex-1 truncate text-[15px]">{c.name}</span>
                <span className="text-muted tnum text-[13px]">{Math.round(c.share * 100)}%</span>
                <span className="tnum text-[15px] font-semibold">
                  {formatAmount(c.total, currency)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Card className="mt-3">
          <Empty
            title={kind === 'expense' ? 'Трат ещё нет' : 'Доходов ещё нет'}
            hint="Запиши операцию — она появится здесь сразу."
            action={
              <Button className="w-full" onClick={() => setAdding(true)}>
                Добавить запись
              </Button>
            }
          />
        </Card>
      )}

      <Button className="mt-3 w-full" onClick={() => setAdding(true)}>
        + Новая запись
      </Button>

      {!state.hasTransactions && (
        <Link
          href="/quick"
          onClick={() => haptic('light')}
          className="bg-accent-soft mt-3 flex items-center gap-3 rounded-2xl p-4 active:opacity-70"
        >
          <span className="text-[22px]">⚡️</span>
          <span className="min-w-0 flex-1">
            <span className="text-accent block text-[15px] font-semibold">
              Записывай в одно касание
            </span>
            <span className="text-muted block text-[13px]">
              Настрой быструю команду — 2 минуты
            </span>
          </span>
          <span className="text-accent">›</span>
        </Link>
      )}

      {adding && <AddSheet onClose={() => setAdding(false)} onSaved={reload} />}
    </div>
  )
}

function AccountSwitcher({
  accounts,
  current,
  onSelect,
}: {
  accounts: { id: number; name: string; emoji: string }[]
  current: number | null
  onSelect: (id: number) => void
}) {
  const [open, setOpen] = useState(false)
  const account = accounts.find((a) => a.id === current)

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="bg-surface flex items-center gap-2 rounded-xl px-3 py-2 text-[15px] font-medium"
      >
        <span>{account?.emoji ?? '🏠'}</span>
        {account?.name ?? 'Счёт'}
        <span className="text-muted text-[11px]">▾</span>
      </button>
      {open && accounts.length > 0 && (
        <ul className="bg-surface absolute z-20 mt-1 w-48 overflow-hidden rounded-xl shadow-lg">
          {accounts.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => {
                  onSelect(a.id)
                  setOpen(false)
                }}
                className={`border-line flex w-full items-center gap-2 border-b px-3 py-2.5 text-left text-[15px] last:border-b-0 ${
                  a.id === current ? 'text-accent' : ''
                }`}
              >
                <span>{a.emoji}</span>
                {a.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function StepButton({ dir, onClick }: { dir: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={dir === 'prev' ? 'Предыдущий период' : 'Следующий период'}
      className="text-accent px-2 py-1 text-[18px] leading-none"
    >
      {dir === 'prev' ? '‹' : '›'}
    </button>
  )
}
