'use client'

import { useState } from 'react'
import { useApp } from '@/components/tg-provider'
import { Button, Card, Empty, Screen, Segmented, Spinner } from '@/components/ui'

export default function CategoriesPage() {
  const { state, loading, error, api, refresh, notify } = useApp()
  const [kind, setKind] = useState<'expense' | 'income'>('expense')
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('')
  const [keywords, setKeywords] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  if (loading) return <Spinner />
  if (error || !state) {
    return (
      <div className="px-4 pt-10">
        <Empty title="Не удалось загрузить" hint={error ?? undefined} />
      </div>
    )
  }

  const list = state.categories.filter((c) => c.kind === kind)

  async function create() {
    if (!name.trim()) {
      setFormError('Укажите название')
      return
    }
    setBusy(true)
    setFormError(null)
    try {
      await api('/api/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          emoji: emoji.trim() || '🏷️',
          kind,
          keywords: keywords.split(',').map((k) => k.trim()).filter(Boolean),
        }),
      })
      notify('success')
      setName('')
      setEmoji('')
      setKeywords('')
      setAdding(false)
      await refresh()
    } catch (err) {
      notify('error')
      setFormError(err instanceof Error ? err.message : 'Не удалось создать')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: number) {
    try {
      await api(`/api/categories/${id}`, { method: 'DELETE' })
      await refresh()
    } catch (err) {
      notify('error')
      setFormError(err instanceof Error ? err.message : 'Не удалось удалить')
    }
  }

  return (
    <Screen title="Категории">
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'expense', label: 'Траты' },
          { value: 'income', label: 'Доходы' },
        ]}
      />

      <Card className="mt-3 overflow-hidden">
        <ul>
          {list.map((c) => (
            <li
              key={c.id}
              className="border-line flex items-center gap-3 border-b px-4 py-3 last:border-b-0"
            >
              <span className="bg-surface-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[17px]">
                {c.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px]">{c.name}</span>
                {c.keywords.length > 0 && (
                  <span className="text-muted block truncate text-[12px]">
                    {c.keywords.slice(0, 4).join(', ')}
                  </span>
                )}
              </span>
              {c.isSystem ? (
                <span className="text-muted bg-surface-2 rounded-md px-2 py-0.5 text-[11px]">
                  системная
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => remove(c.id)}
                  aria-label={`Удалить ${c.name}`}
                  className="text-muted px-2 text-[18px] active:opacity-60"
                >
                  ×
                </button>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {formError && <p className="text-danger mt-3 text-center text-[14px]">{formError}</p>}

      {adding ? (
        <Card className="mt-3 space-y-2 p-4">
          <div className="flex gap-2">
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              placeholder="🏷️"
              aria-label="Эмодзи"
              className="bg-surface-2 w-16 rounded-xl px-3 py-3 text-center text-[17px] outline-none"
            />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Название"
              aria-label="Название категории"
              className="bg-surface-2 flex-1 rounded-xl px-4 py-3 text-[15px] outline-none"
            />
          </div>
          <input
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="Ключевые слова через запятую: такси, метро"
            aria-label="Ключевые слова"
            className="bg-surface-2 w-full rounded-xl px-4 py-3 text-[15px] outline-none"
          />
          <p className="text-muted text-[12px]">
            По этим словам категория подставляется автоматически при быстром вводе.
          </p>
          <div className="flex gap-2 pt-1">
            <Button variant="ghost" className="flex-1" onClick={() => setAdding(false)}>
              Отмена
            </Button>
            <Button className="flex-[2]" onClick={create} disabled={busy}>
              {busy ? 'Создаю…' : 'Создать'}
            </Button>
          </div>
        </Card>
      ) : (
        <Button className="mt-3 w-full" onClick={() => setAdding(true)}>
          + Новая категория
        </Button>
      )}
    </Screen>
  )
}
