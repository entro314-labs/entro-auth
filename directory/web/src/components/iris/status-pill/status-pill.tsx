import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'

import { cn } from '../lib/utils'

const statusPillVariants = cva(
  'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-label leading-none font-medium',
  {
    variants: {
      tone: {
        green: 'bg-green-tint text-green',
        orange: 'bg-orange-tint text-orange',
        red: 'bg-red-tint text-red',
        accent: 'bg-accent-tint text-accent-ink',
        neutral: 'bg-inset text-ink-2',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

/**
 * The tint of a pill: green, orange and red for states, accent for work in motion, neutral for the
 * rest.
 */
export type StatusPillTone = NonNullable<VariantProps<typeof statusPillVariants>['tone']>

/* the leading dot lives on a separate element, so its color stays a small lookup */
const dotColor: Record<StatusPillTone, string> = {
  green: 'bg-green',
  orange: 'bg-orange',
  red: 'bg-red',
  accent: 'bg-accent',
  neutral: 'bg-ink-3',
}

export function StatusPill({
  tone = 'neutral',
  children,
  dot = true,
  icon,
  className,
}: {
  tone?: StatusPillTone
  children: React.ReactNode
  dot?: boolean
  /**
   * A leading glyph shown in place of the dot, so each state keeps its own shape in greyscale.
   * Decorative: the label names the state.
   */
  icon?: React.ReactNode
  className?: string
}) {
  return (
    <span className={cn(statusPillVariants({ tone }), className)}>
      {icon ? (
        <span
          aria-hidden="true"
          className="-ml-0.5 inline-flex size-3 shrink-0 items-center justify-center [&>svg]:size-3"
        >
          {icon}
        </span>
      ) : (
        dot && <span className={cn('size-1.5 rounded-full', dotColor[tone])} />
      )}
      {children}
    </span>
  )
}
