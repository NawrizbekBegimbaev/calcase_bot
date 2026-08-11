'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import useSWR from 'swr'

export type Category = {
  id: number
  name: string
  emoji: string
  kind: 'expense' | 'income'
  isSystem: boolean
  sort: number
  keywords: string[]
}

export type Account = {
  id: number
  name: string
  emoji: string
  currency: string
  isDefault: boolean
}

export type AppState = {
  user: {
    id: number
    firstName: string | null
    currency: string
    timezone: string
    theme: 'system' | 'light' | 'dark'
    quickToken: string
  }
  accounts: Account[]
  categories: Category[]
  hasTransactions: boolean
  install: { shortcutUrl: string | null; videoUrl: string | null }
}

type Ctx = {
  state: AppState | null
  error: string | null
  loading: boolean
  accountId: number | null
  setAccountId: (id: number) => void
  refresh: () => Promise<unknown>
  api: <T>(path: string, init?: RequestInit) => Promise<T>
  haptic: (style?: 'light' | 'medium' | 'rigid' | 'soft') => void
  notify: (type: 'success' | 'error' | 'warning') => void
}

const TelegramCtx = createContext<Ctx | null>(null)

type WebApp = {
  initData: string
  colorScheme: 'light' | 'dark'
  ready: () => void
  expand: () => void
  onEvent: (event: string, cb: () => void) => void
  offEvent: (event: string, cb: () => void) => void
  HapticFeedback?: {
    impactOccurred: (style: string) => void
    notificationOccurred: (type: string) => void
  }
}

function webApp(): WebApp | null {
  if (typeof window === 'undefined') return null
  return (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp ?? null
}

/** Telegram's colour scheme, read as an external store so it stays in sync. */
function subscribeScheme(onChange: () => void) {
  const tg = webApp()
  tg?.onEvent('themeChanged', onChange)
  return () => tg?.offEvent('themeChanged', onChange)
}

export function useTelegramScheme(): 'light' | 'dark' | null {
  return useSyncExternalStore(
    subscribeScheme,
    () => webApp()?.colorScheme ?? null,
    () => null,
  )
}

/**
 * Telegram also puts the launch params in the URL fragment. Some clients hand the
 * page a WebApp object whose `initData` is empty, so fall back to reading it there.
 */
function initDataFromHash(): string {
  if (typeof window === 'undefined') return ''
  const hash = window.location.hash.replace(/^#/, '')
  if (!hash) return ''
  return new URLSearchParams(hash).get('tgWebAppData') ?? ''
}

export function getInitData(): string {
  return webApp()?.initData || initDataFromHash()
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const initData = getInitData()
  const res = await fetch(path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(initData ? { authorization: `tma ${initData}` } : {}),
      ...(init?.headers ?? {}),
    },
  })
  const payload = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error((payload as { error?: string }).error ?? `Ошибка ${res.status}`)
  return payload as T
}

export function TelegramProvider({ children }: { children: ReactNode }) {
  const [pickedAccount, setPickedAccount] = useState<number | null>(null)
  const scheme = useTelegramScheme()

  const { data, error, isLoading, mutate } = useSWR<AppState>('/api/state', apiFetch, {
    revalidateOnFocus: false,
  })

  // Telegram needs an explicit handshake before the viewport is usable.
  useEffect(() => {
    const tg = webApp()
    tg?.ready()
    tg?.expand()
  }, [])

  const preference = data?.user.theme ?? 'system'
  useEffect(() => {
    const root = document.documentElement
    if (preference !== 'system') {
      root.dataset.theme = preference
    } else if (scheme) {
      // Inside Telegram the client's own scheme wins.
      root.dataset.theme = scheme
    } else {
      delete root.dataset.theme
    }
  }, [preference, scheme])

  const accountId =
    pickedAccount ?? data?.accounts.find((a) => a.isDefault)?.id ?? data?.accounts[0]?.id ?? null

  const haptic = useCallback((style: 'light' | 'medium' | 'rigid' | 'soft' = 'light') => {
    webApp()?.HapticFeedback?.impactOccurred(style)
  }, [])

  const notify = useCallback((type: 'success' | 'error' | 'warning') => {
    webApp()?.HapticFeedback?.notificationOccurred(type)
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      state: data ?? null,
      error: error instanceof Error ? error.message : null,
      loading: isLoading,
      accountId,
      setAccountId: setPickedAccount,
      refresh: () => mutate(),
      api: apiFetch,
      haptic,
      notify,
    }),
    [data, error, isLoading, accountId, mutate, haptic, notify],
  )

  return <TelegramCtx.Provider value={value}>{children}</TelegramCtx.Provider>
}

export function useApp() {
  const ctx = useContext(TelegramCtx)
  if (!ctx) throw new Error('useApp must be used inside TelegramProvider')
  return ctx
}
