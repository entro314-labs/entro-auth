'use client'

import { motion, useInView, useReducedMotion } from 'motion/react'
import { useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

export interface SectionHeaderProps {
  /** The heading text. */
  title: string
  /** A short sentence-case label on the top row, such as "Pricing" or "How it works". */
  eyebrow: string
  /** A plain position marker before the eyebrow, such as "01". */
  index?: string
  /**
   * A standfirst. In a section it sits beside the title when there is room and under it when there
   * is not; on a page it sits under the title.
   */
  description?: ReactNode
  /**
   * `section` renders an h2 with the standfirst beside it. `page` renders a larger h1 with room for
   * a marker and an action row.
   */
  level?: 'section' | 'page'
  /** Shows the small arc glyph at the start of the top row. */
  mark?: boolean
  /** Page only: a badge or pill beside the eyebrow, such as a StatusPill. */
  marker?: ReactNode
  /** Page only: buttons or links under the standfirst. */
  actions?: ReactNode
  /** Id of the heading, for `aria-labelledby` on the surrounding section. */
  id?: string
  className?: string
}

const subscribeHydration = () => () => {}
/**
 * Matches the delay of the stylesheet fallback: scripts that arrive later find the mark already
 * drawn and leave it.
 */
const FALLBACK_MS = 2400
const lateBoot = typeof window !== 'undefined' && performance.now() > FALLBACK_MS
const enter = [...motionTokens.ease.enter] as [number, number, number, number]
/**
 * Server rendered marks start undrawn; if scripts are late, the stylesheet draws them after 2.4s.
 * Dropped on hydration.
 */
const PENDING = 'animate-section-header-settle motion-reduce:animate-none'

/** An arc resting on a hairline. The arc draws itself the first time the header scrolls into view. */
function Mark({ drawn, instant, pending }: { drawn: boolean; instant: boolean; pending: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 14"
      fill="none"
      className="h-3.5 w-7 shrink-0 text-accent"
    >
      <motion.path
        d="M4 12 A 10 10 0 0 1 24 12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        pathLength={1}
        strokeDasharray="1 2"
        className={cn('motion-reduce:[stroke-dashoffset:0]!', pending && PENDING)}
        initial={false}
        animate={{ strokeDashoffset: drawn ? 0 : 1 }}
        transition={instant ? { duration: 0 } : { duration: 0.8, delay: 0.1, ease: enter }}
      />
      <line
        x1="1"
        y1="12"
        x2="27"
        y2="12"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        opacity={0.4}
      />
    </svg>
  )
}

/**
 * A heading unit: a top row with a small arc glyph, an optional index and a sentence-case eyebrow,
 * then a display title with an optional standfirst. `level="section"` closes the top row with a
 * hairline and sets the standfirst beside the title on wide containers; `level="page"` is a larger,
 * left-aligned page title with a marker slot and an action row. The arc draws once on first view;
 * with reduced motion it is simply there.
 */
export function SectionHeader({
  title,
  eyebrow,
  index,
  description,
  level = 'section',
  mark = true,
  marker,
  actions,
  id,
  className,
}: SectionHeaderProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const reduced = useReducedMotion()
  const hydrated = useSyncExternalStore(
    subscribeHydration,
    () => true,
    () => false,
  )
  const [serverRendered] = useState(!hydrated)
  const instant = (hydrated && reduced) || (hydrated && serverRendered && lateBoot)
  const page = level === 'page'
  const Heading = page ? 'h1' : 'h2'

  const topRow = (
    <div ref={ref} className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
      {mark && <Mark drawn={instant || inView} instant={instant} pending={!hydrated} />}
      {index && <span className="font-code text-xs text-accent-ink tabular-nums">{index}</span>}
      <p className="m-0 text-sm leading-body text-ink-2">{eyebrow}</p>
      {page ? marker : <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-line" />}
    </div>
  )

  if (page)
    return (
      <div className={cn('@container/section-header font-body tracking-body text-ink', className)}>
        {topRow}
        <Heading
          id={id}
          className="mt-6 mb-0 max-w-[20ch] font-display text-[clamp(2.25rem,1.2rem+4.4cqi,var(--text-5xl))] leading-display font-medium tracking-display text-balance"
        >
          {title}
        </Heading>
        {description && (
          <p className="mt-5 mb-0 max-w-160 text-lg leading-body text-pretty text-ink-2 @max-[560px]/section-header:text-base">
            {description}
          </p>
        )}
        {actions && <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    )

  return (
    <div className={cn('@container/section-header font-body tracking-body text-ink', className)}>
      {topRow}
      <div
        className={cn(
          'mt-6 grid gap-x-12 gap-y-4',
          description &&
            '@min-[720px]/section-header:grid-cols-2 @min-[720px]/section-header:items-end',
        )}
      >
        <Heading
          id={id}
          className="m-0 font-display text-[clamp(1.75rem,1rem+3cqi,var(--text-4xl))] leading-display font-medium tracking-display text-balance"
        >
          {title}
        </Heading>
        {description && (
          <p className="m-0 max-w-136 text-base leading-body text-pretty text-ink-2 @min-[720px]/section-header:justify-self-end @min-[720px]/section-header:pb-1">
            {description}
          </p>
        )}
      </div>
    </div>
  )
}

export default SectionHeader
