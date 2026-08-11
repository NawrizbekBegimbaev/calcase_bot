'use client'

import type { ReactNode } from 'react'

export function Screen({ title, right, children }: { title?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="px-4 pt-4">
      {(title || right) && (
        <header className="mb-3 flex min-h-9 items-center justify-between">
          <h1 className="text-[17px] font-semibold">{title}</h1>
          {right}
        </header>
      )}
      {children}
    </div>
  )
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <section className={`bg-surface rounded-2xl ${className}`}>{children}</section>
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
}) {
  return (
    <div className={`bg-surface-2 flex gap-1 rounded-xl p-1 ${size === 'sm' ? 'text-[13px]' : 'text-[15px]'}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`flex-1 rounded-lg py-2 font-medium transition-colors ${
            value === o.value ? 'bg-surface text-accent shadow-sm' : 'text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  disabled,
  className = '',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'danger'
  type?: 'button' | 'submit'
  disabled?: boolean
  className?: string
}) {
  const styles = {
    primary: 'bg-accent text-accent-fg',
    ghost: 'bg-surface-2 text-fg',
    danger: 'bg-surface-2 text-danger',
  }[variant]

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-xl px-4 py-3.5 text-[15px] font-semibold transition-opacity active:opacity-70 disabled:opacity-40 ${styles} ${className}`}
    >
      {children}
    </button>
  )
}

export function Empty({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {hint && <p className="text-muted text-[14px]">{hint}</p>}
      {action && <div className="mt-3 w-full">{action}</div>}
    </div>
  )
}

export function Spinner() {
  return (
    <div className="flex justify-center py-12">
      <div className="border-line border-t-accent h-6 w-6 animate-spin rounded-full border-2" />
    </div>
  )
}
