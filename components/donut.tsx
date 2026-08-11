'use client'

export const PALETTE = [
  '#e2a04f',
  '#5b8def',
  '#4ec27c',
  '#e06666',
  '#a878e6',
  '#3fb6c4',
  '#e5735f',
  '#8a94a6',
]

/** Stable colour per category so the donut and the legend always agree. */
export function colorFor(key: number | string, index: number) {
  const n = typeof key === 'number' ? key : [...key].reduce((a, c) => a + c.charCodeAt(0), 0)
  return PALETTE[(n + index) % PALETTE.length]
}

export function Donut({
  segments,
  size = 168,
  thickness = 18,
  children,
}: {
  segments: { value: number; color: string }[]
  size?: number
  thickness?: number
  children?: React.ReactNode
}) {
  const radius = (size - thickness) / 2
  const circumference = 2 * Math.PI * radius
  const total = segments.reduce((a, s) => a + s.value, 0)

  let offset = 0

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={thickness}
        />
        {total > 0 &&
          segments.map((s, i) => {
            const length = (s.value / total) * circumference
            const dash = Math.max(length - 2, 0.5) // 2px gap keeps slices readable
            const el = (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={s.color}
                strokeWidth={thickness}
                strokeLinecap="butt"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
              />
            )
            offset += length
            return el
          })}
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  )
}
