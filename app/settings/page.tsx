'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useApp } from '@/components/tg-provider'
import { Card, Empty, Screen, Segmented, Spinner } from '@/components/ui'
import { CopyField } from '@/components/copy-field'

const CURRENCIES = ['UZS', 'USD', 'EUR', 'RUB', 'KZT', 'KGS', 'TJS', 'TRY', 'AED', 'GBP']

export default function SettingsPage() {
  const { state, loading, error, api, refresh, notify } = useApp()
  const [saving, setSaving] = useState(false)

  // Only reached after the loading gate, so this never runs during SSR.
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf('timeZone')
    } catch {
      return ['Asia/Tashkent', 'Europe/Moscow', 'UTC']
    }
  }, [])

  if (loading) return <Spinner />
  if (error || !state) {
    return (
      <div className="px-4 pt-10">
        <Empty title="Не удалось загрузить" hint={error ?? undefined} />
      </div>
    )
  }

  async function patch(body: Record<string, string>) {
    setSaving(true)
    try {
      await api('/api/state', { method: 'PATCH', body: JSON.stringify(body) })
      await refresh()
    } catch {
      notify('error')
    } finally {
      setSaving(false)
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const quickUrl = `${origin}/api/quick`

  return (
    <Screen title="Настройки">
      <Field label="Тема">
        <Segmented
          size="sm"
          value={state.user.theme}
          onChange={(theme) => patch({ theme })}
          options={[
            { value: 'system', label: 'Системная' },
            { value: 'light', label: 'Светлая' },
            { value: 'dark', label: 'Тёмная' },
          ]}
        />
      </Field>

      <Field label="Валюта">
        <Card className="p-1">
          <select
            value={state.user.currency}
            onChange={(e) => patch({ currency: e.target.value })}
            className="bg-surface w-full rounded-xl px-3 py-3 text-[15px] outline-none"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Card>
        <p className="text-muted mt-1 text-[12px]">
          Итоги и баланс считаются в валюте аккаунта.
        </p>
      </Field>

      <Field label="Часовой пояс">
        <Card className="p-1">
          <select
            value={state.user.timezone}
            onChange={(e) => patch({ timezone: e.target.value })}
            className="bg-surface w-full rounded-xl px-3 py-3 text-[15px] outline-none"
          >
            {zones.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </Card>
      </Field>

      <Field label="Быстрый ввод">
        <Card className="overflow-hidden">
          <Link
            href="/quick"
            className="border-line flex items-center gap-3 border-b px-4 py-3.5 active:opacity-70"
          >
            <span className="text-[17px]">⚡️</span>
            <span className="flex-1 text-[15px]">Настроить быструю команду</span>
            <span className="text-muted">›</span>
          </Link>
          <div className="space-y-3 p-4">
            <CopyField label="Токен" value={state.user.quickToken} secret />
            <CopyField label="URL запроса" value={quickUrl} />
          </div>
        </Card>
      </Field>

      <div className="text-muted mt-6 mb-2 flex items-center justify-between px-1 text-[13px]">
        <span>Версия</span>
        <span>{saving ? 'сохраняю…' : '1.0.0'}</span>
      </div>
    </Screen>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <p className="text-muted mb-1.5 px-1 text-[12px] tracking-wide uppercase">{label}</p>
      {children}
    </div>
  )
}

