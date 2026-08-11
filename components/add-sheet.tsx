'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useApp, type Category } from './tg-provider'
import { Button, Segmented } from './ui'

export type EditingRecord = {
  id: number
  kind: 'expense' | 'income'
  amount: number
  note: string | null
  categoryId: number | null
}

type Props = {
  onClose: () => void
  onSaved: () => void
  /** Pre-fills the form when editing an existing record. */
  editing?: EditingRecord | null
}

/**
 * Rendered conditionally by the parent, so mounting is what resets the form —
 * no prop-to-state syncing needed.
 */
export function AddSheet({ onClose, onSaved, editing }: Props) {
  const { state, accountId, api, notify } = useApp()
  const [kind, setKind] = useState<'expense' | 'income'>(editing?.kind ?? 'expense')
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '')
  const [note, setNote] = useState(editing?.note ?? '')
  const [categoryId, setCategoryId] = useState<number | null>(editing?.categoryId ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const amountRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const t = setTimeout(() => amountRef.current?.focus(), 60)
    return () => clearTimeout(t)
  }, [])

  const categories = useMemo(
    () => (state?.categories ?? []).filter((c) => c.kind === kind),
    [state?.categories, kind],
  )

  const currency = state?.user.currency ?? 'UZS'

  async function save() {
    const value = Number(amount.replace(/\s/g, '').replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) {
      setError('Введите сумму')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const body = JSON.stringify({
        amount: value,
        note: note.trim() || null,
        kind,
        categoryId,
        accountId,
      })
      if (editing) {
        await api(`/api/transactions/${editing.id}`, { method: 'PATCH', body })
      } else {
        await api('/api/transactions', { method: 'POST', body })
      }
      notify('success')
      onSaved()
      onClose()
    } catch (err) {
      notify('error')
      setError(err instanceof Error ? err.message : 'Не удалось сохранить')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!editing) return
    setBusy(true)
    try {
      await api(`/api/transactions/${editing.id}`, { method: 'DELETE' })
      notify('success')
      onSaved()
      onClose()
    } catch (err) {
      notify('error')
      setError(err instanceof Error ? err.message : 'Не удалось удалить')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-surface animate-sheet mx-auto w-full max-w-lg rounded-t-3xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-line mx-auto mb-4 h-1 w-10 rounded-full" />

        <Segmented
          value={kind}
          onChange={(k) => {
            setKind(k)
            setCategoryId(null)
          }}
          options={[
            { value: 'expense', label: 'Трата' },
            { value: 'income', label: 'Доход' },
          ]}
        />

        <div className="mt-4">
          <input
            ref={amountRef}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d\s.,]/g, ''))}
            placeholder="0"
            aria-label="Сумма"
            className="tnum bg-surface-2 w-full rounded-2xl px-4 py-4 text-center text-[34px] font-bold outline-none"
          />
          <p className="text-muted mt-1 text-center text-[13px]">{currency}</p>
        </div>

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Описание — например, «такси»"
          aria-label="Описание"
          className="bg-surface-2 mt-3 w-full rounded-xl px-4 py-3 text-[15px] outline-none"
        />

        <CategoryPicker categories={categories} value={categoryId} onChange={setCategoryId} />

        {error && <p className="text-danger mt-3 text-center text-[14px]">{error}</p>}

        <div className="mt-4 flex gap-2">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Отмена
          </Button>
          <Button onClick={save} disabled={busy} className="flex-[2]">
            {busy ? 'Сохраняю…' : editing ? 'Сохранить' : 'Добавить'}
          </Button>
        </div>

        {editing && (
          <Button variant="danger" onClick={remove} disabled={busy} className="mt-2 w-full">
            Удалить запись
          </Button>
        )}
      </div>
    </div>
  )
}

function CategoryPicker({
  categories,
  value,
  onChange,
}: {
  categories: Category[]
  value: number | null
  onChange: (id: number | null) => void
}) {
  return (
    <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
      <button
        type="button"
        onClick={() => onChange(null)}
        className={`shrink-0 rounded-xl px-3 py-2 text-[14px] ${
          value === null ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted'
        }`}
      >
        ✨ Авто
      </button>
      {categories.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onChange(c.id)}
          className={`shrink-0 rounded-xl px-3 py-2 text-[14px] whitespace-nowrap ${
            value === c.id ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-fg'
          }`}
        >
          {c.emoji} {c.name}
        </button>
      ))}
    </div>
  )
}
