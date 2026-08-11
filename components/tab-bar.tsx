'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useApp } from './tg-provider'

const TABS = [
  { href: '/', label: 'Главная', icon: WalletIcon },
  { href: '/records', label: 'Записи', icon: ListIcon },
  { href: '/categories', label: 'Категории', icon: TagIcon },
  { href: '/settings', label: 'Настройки', icon: SlidersIcon },
] as const

export function TabBar() {
  const pathname = usePathname()
  const { haptic } = useApp()

  // /shortcut is opened in Safari, not inside Telegram — no app chrome there.
  if (!TABS.some((t) => t.href === pathname)) return null

  return (
    <nav className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-lg border-t pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="grid grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={() => haptic('light')}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 py-2.5 text-[11px] transition-colors ${
                  active ? 'text-accent' : 'text-muted'
                }`}
              >
                <Icon active={active} />
                {label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

type IconProps = { active: boolean }
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

function WalletIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : 0}>
      <rect x="3" y="6" width="18" height="13" rx="3.5" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

function ListIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : 0}>
      <rect x="5" y="3" width="14" height="18" rx="3" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </svg>
  )
}

function TagIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} fill={active ? 'currentColor' : 'none'} fillOpacity={active ? 0.14 : 0}>
      <path d="M4 12.6V5.5A1.5 1.5 0 0 1 5.5 4h7.1c.4 0 .8.16 1.06.44l6.4 6.4a1.5 1.5 0 0 1 0 2.12l-7.1 7.1a1.5 1.5 0 0 1-2.12 0l-6.4-6.4A1.5 1.5 0 0 1 4 12.6Z" />
      <circle cx="8.6" cy="8.6" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  )
}

function SlidersIcon({ active }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" {...stroke} fill="none" strokeWidth={active ? 2.1 : 1.7}>
      <path d="M4 8h10M18 8h2M4 16h4M12 16h8" />
      <circle cx="16" cy="8" r="2" />
      <circle cx="10" cy="16" r="2" />
    </svg>
  )
}
