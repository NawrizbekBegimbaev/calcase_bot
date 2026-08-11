'use client'

import { useState } from 'react'

export function CopyField({
  label,
  value,
  secret,
}: {
  label: string
  value: string
  secret?: boolean
}) {
  const [copied, setCopied] = useState(false)
  const [shown, setShown] = useState(!secret)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard is unavailable — at least let them select it by hand.
      setShown(true)
    }
  }

  return (
    <div>
      <p className="text-muted mb-1 text-[12px]">{label}</p>
      <div className="bg-surface-2 flex items-center gap-2 rounded-xl px-3 py-2.5">
        <code className="min-w-0 flex-1 truncate text-[13px]">
          {shown ? value : '•'.repeat(24)}
        </code>
        {secret && (
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            className="text-muted shrink-0 text-[12px]"
          >
            {shown ? 'скрыть' : 'показать'}
          </button>
        )}
        <button type="button" onClick={copy} className="text-accent shrink-0 text-[13px] font-medium">
          {copied ? 'скопировано' : 'копировать'}
        </button>
      </div>
    </div>
  )
}
