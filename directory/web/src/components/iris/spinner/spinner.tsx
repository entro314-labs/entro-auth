import type { CSSProperties, HTMLAttributes } from 'react'

import { cn } from '../lib/utils'

export type SpinnerVariant = 'ring' | 'bars' | 'dots'
export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg'
export type SpinnerTone = 'current' | 'muted' | 'accent'

export interface SpinnerProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'children'> {
  /**
   * `ring` for waits inside controls, `bars` for a panel or page that is loading, `dots` for a
   * reply being written.
   */
  variant?: SpinnerVariant
  size?: SpinnerSize
  tone?: SpinnerTone
  /**
   * What is loading, read by screen readers. Pass `false` when nearby text already says it, such as
   * a "Saving" button.
   */
  label?: string | false
}

const sizes: Record<SpinnerSize, number> = { xs: 12, sm: 16, md: 20, lg: 28 }
const tones: Record<SpinnerTone, string> = {
  current: 'text-current',
  muted: 'text-ink-3',
  accent: 'text-accent',
}

/**
 * Eight bars around a centre, each fading after the one before it, so the light turns without
 * anything moving.
 */
function Bars() {
  return (
    <svg viewBox="0 0 24 24" className="size-full" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <rect
          key={index}
          x="11"
          y="2"
          width="2"
          height="6"
          rx="1"
          fill="currentColor"
          transform={`rotate(${index * 45} 12 12)`}
          className="animate-spinner-bar"
          style={{ animationDelay: `${(index - 8) * 0.1}s` }}
        />
      ))}
    </svg>
  )
}

/**
 * A faint track with a quarter arc that turns on it; reduced motion holds the arc still and
 * breathes it instead.
 */
function Ring({ stroke }: { stroke: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="size-full" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r={12 - stroke}
        stroke="currentColor"
        strokeOpacity=".18"
        strokeWidth={stroke * 2}
      />
      <circle
        cx="12"
        cy="12"
        r={12 - stroke}
        stroke="currentColor"
        strokeWidth={stroke * 2}
        strokeLinecap="round"
        pathLength="100"
        strokeDasharray="28 72"
        className="origin-center animate-[spin_.75s_linear_infinite] motion-reduce:animate-spinner-breathe"
      />
    </svg>
  )
}

/** Three dots that rise and brighten in turn; reduced motion keeps only the brightening. */
function Dots() {
  return (
    <span className="flex size-full items-center justify-between px-[8%]" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="aspect-square w-[22%] animate-spinner-dot rounded-full bg-current motion-reduce:animate-spinner-breathe"
          style={{ animationDelay: `${index * 0.16}s` }}
        />
      ))}
    </span>
  )
}

/** An indicator for work of unknown length: a turning ring, a ring of fading bars, or three dots. */
export function Spinner({
  variant = 'ring',
  size = 'md',
  tone = 'current',
  label = 'Loading',
  className,
  style,
  ...props
}: SpinnerProps) {
  const px = sizes[size]
  // The stroke thickens a little with size but stays a hairline at 12px, in viewBox units of a 24px box.
  const stroke = px <= 12 ? 1.5 : px <= 16 ? 1.25 : 1.1
  return (
    <span
      {...props}
      role={label === false ? undefined : 'status'}
      aria-hidden={label === false ? true : undefined}
      className={cn('inline-flex flex-none align-middle', tones[tone], className)}
      style={
        { width: px, height: variant === 'dots' ? px / 2 : px, ...style } satisfies CSSProperties
      }
    >
      {variant === 'bars' ? <Bars /> : variant === 'dots' ? <Dots /> : <Ring stroke={stroke} />}
      {label === false ? null : <span className="sr-only">{label}</span>}
    </span>
  )
}

export default Spinner
