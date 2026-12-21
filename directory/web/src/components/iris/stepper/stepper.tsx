'use client'

import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

export type StepperOrientation = 'horizontal' | 'vertical'
export type StepperStatus = 'complete' | 'current' | 'upcoming' | 'error'

export interface StepperStep {
  /** Stable key, so each step keeps its own motion when the list changes. */
  id: string
  label: string
  /** A short hint under the label. */
  description?: string
  /**
   * Marks the step as failed: the marker morphs into an alert and this message replaces the
   * description.
   */
  error?: string
}

/**
 * A steps indicator for onboarding, checkout, and setup flows. Place it above (horizontal) or
 * beside (vertical) the step content and drive it with `current`; set `current` to `steps.length`
 * once every step is done. Pass `onStepSelect` to let people return to completed steps by click or
 * keyboard. For a multi-step form that owns its own content, use MultiStepForm.
 */
export interface StepperProps {
  steps: StepperStep[]
  /** Index of the step in progress. `steps.length` marks the whole flow complete. */
  current: number
  orientation?: StepperOrientation
  /**
   * Called with the index of a completed step when it is chosen. Without it the stepper is a
   * read-only indicator.
   */
  onStepSelect?: (index: number) => void
  /** `current` shows only the active step's description, for tight spaces. Errors always show. */
  details?: 'all' | 'current'
  /**
   * Markers only; labels stay available to assistive tech. Horizontal steppers switch to this below
   * 30rem on their own and show the current step's label underneath.
   */
  compact?: boolean
  /** Accessible name for the stepper. */
  label?: string
  /** Announced, and shown in the compact caption, once every step is complete. */
  completeLabel?: string
  className?: string
}

type GlyphKind = 'number' | 'check' | 'error'

const blur = (radius: number) => `blur(${radius}px)`
const still = { duration: 0 } as const
const leave = {
  duration: motionTokens.duration.fast,
  ease: [...motionTokens.ease.standard],
} as const
const settle = {
  duration: motionTokens.duration.standard,
  ease: [...motionTokens.ease.enter],
} as const
const textFrom = { opacity: 0, y: '0.3em', filter: blur(motionTokens.blur.soft) }
const textRest = { opacity: 1, y: 0, filter: blur(0) }
const textGone = { opacity: 0, y: '-0.3em', filter: blur(motionTokens.blur.subtle) }
const glyphFrom = { opacity: 0, scale: 0.5, filter: blur(motionTokens.blur.subtle) }
const glyphRest = { opacity: 1, scale: 1, filter: blur(0) }
const srOnly = 'absolute m-0 size-px overflow-hidden whitespace-nowrap p-0 [clip-path:inset(50%)]'
/** The same visually hidden box, applied once a horizontal stepper is narrower than 30rem. */
const srOnlyNarrow =
  '@max-[30rem]/stepper:absolute @max-[30rem]/stepper:m-0 @max-[30rem]/stepper:size-px @max-[30rem]/stepper:overflow-hidden @max-[30rem]/stepper:whitespace-nowrap @max-[30rem]/stepper:p-0 @max-[30rem]/stepper:[clip-path:inset(50%)]'
const detailText = 'block pt-0.5 text-(length:--text-xs) leading-body font-normal wrap-break-word'
const descriptionText = cn(detailText, 'text-ink-3')
const errorText = cn(detailText, 'text-red')
const discTone: Record<StepperStatus, string> = {
  upcoming: 'bg-surface text-ink-3 shadow-[inset_0_0_0_1px_var(--line-strong)]',
  current: 'bg-surface text-ink shadow-[inset_0_0_0_1.5px_var(--accent)]',
  complete: 'bg-accent text-on-accent shadow-[inset_0_0_0_1px_var(--accent)]',
  error:
    'bg-[color-mix(in_oklab,var(--red)_10%,var(--surface))] text-red shadow-[inset_0_0_0_1.5px_var(--red)]',
}
/** Hover answers only on steps you can return to. */
const discHover: Partial<Record<StepperStatus, string>> = {
  complete:
    'group-hover/head:bg-accent-ink group-hover/head:shadow-[inset_0_0_0_1px_var(--accent-ink)]',
  error: 'group-hover/head:bg-[color-mix(in_oklab,var(--red)_18%,var(--surface))]',
}
const labelTone: Record<StepperStatus, string> = {
  upcoming: 'text-ink-3',
  current: 'text-ink',
  complete: 'text-ink-2',
  error: 'text-ink',
}

/**
 * Text that rises in with a small blur when it changes. Its slot springs to the new height, so a
 * message that wraps eases the steps below it down instead of pushing them; unrelated resizes
 * (fonts, container width) follow exactly.
 */
function SwapText({
  text,
  className,
  reduced,
}: {
  text?: string
  className?: string
  reduced: boolean
}) {
  const inner = useRef<HTMLSpanElement>(null)
  const armedUntil = useRef(0)
  const height = useMotionValue<number | 'auto'>('auto')
  useLayoutEffect(() => {
    armedUntil.current = performance.now() + 700
  }, [text])
  useEffect(() => {
    const node = inner.current,
      slot = node?.parentElement
    if (!node || !slot || typeof ResizeObserver === 'undefined') return
    let measured = false
    const observer = new ResizeObserver(() => {
      const next = node.offsetHeight
      if (!measured || reduced || performance.now() > armedUntil.current) {
        measured = true
        height.jump(next)
        return
      }
      animate(height, next, motionTokens.spring.smooth)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [height, reduced])
  return (
    <motion.span className="block" style={{ height }}>
      <span ref={inner} className="relative block">
        <AnimatePresence mode="popLayout" initial={false}>
          {text ? (
            <motion.span
              key={`${className}:${text}`}
              className={className}
              initial={textFrom}
              animate={textRest}
              exit={{ ...textGone, transition: reduced ? still : leave }}
              transition={reduced ? still : settle}
            >
              {text}
            </motion.span>
          ) : null}
        </AnimatePresence>
      </span>
    </motion.span>
  )
}

/**
 * The number, check, and alert share one spot: the outgoing glyph shrinks away while the next one
 * pops in and draws its stroke.
 */
function Glyph({
  kind,
  number,
  delay,
  reduced,
}: {
  kind: GlyphKind
  number: number
  delay: number
  reduced: boolean
}) {
  const pop = reduced
    ? still
    : {
        scale: { ...motionTokens.spring.snappy, delay },
        opacity: { duration: motionTokens.duration.fast, delay },
        filter: { duration: motionTokens.duration.fast, delay },
      }
  const exit = { ...glyphFrom, transition: reduced ? still : leave }
  const draw = reduced
    ? still
    : {
        duration: motionTokens.duration.standard,
        ease: motionTokens.ease.enter,
        delay: delay + 0.04,
      }
  if (kind === 'number')
    return (
      <motion.span
        className="grid place-items-center [grid-area:1/1]"
        initial={glyphFrom}
        animate={glyphRest}
        exit={exit}
        transition={pop}
      >
        {number}
      </motion.span>
    )
  return (
    <motion.svg
      className="grid size-3.5 place-items-center [grid-area:1/1]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={glyphFrom}
      animate={glyphRest}
      exit={exit}
      transition={pop}
    >
      {kind === 'check' ? (
        <motion.path
          d="M5.5 12.5l4.25 4.25L18.5 8"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={draw}
        />
      ) : (
        <>
          <motion.path
            d="M12 6.75v6.5"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={draw}
          />
          <motion.circle
            cx={12}
            cy={17.4}
            r={1.4}
            fill="currentColor"
            stroke="none"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={reduced ? still : { ...motionTokens.spring.snappy, delay: delay + 0.16 }}
          />
        </>
      )}
    </motion.svg>
  )
}

/**
 * The ring grows out from behind the disc once progress arrives, so the eye lands on the new step
 * after the connector fills.
 */
function Marker({
  number,
  kind,
  status,
  current,
  clickable,
  glyphDelay,
  ringDelay,
  reduced,
}: {
  number: number
  kind: GlyphKind
  status: StepperStatus
  current: boolean
  clickable: boolean
  glyphDelay: number
  ringDelay: number
  reduced: boolean
}) {
  return (
    <span className="relative grid size-(--marker) flex-none place-items-center" aria-hidden="true">
      <AnimatePresence initial={false}>
        {current ? (
          <motion.span
            key="ring"
            className={cn(
              'absolute -inset-(--halo) rounded-full transition-[background-color] duration-standard ease-standard motion-reduce:transition-none',
              status === 'error'
                ? 'bg-[color-mix(in_oklab,var(--red)_16%,transparent)]'
                : 'bg-accent-tint',
            )}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6, transition: reduced ? still : leave }}
            transition={
              reduced
                ? still
                : {
                    scale: { ...motionTokens.spring.snappy, delay: ringDelay },
                    opacity: { duration: motionTokens.duration.fast, delay: ringDelay },
                  }
            }
          />
        ) : null}
      </AnimatePresence>
      <span
        className={cn(
          'relative grid size-full place-items-center rounded-full text-(length:--text-xs) leading-none font-medium tabular-nums transition-[background-color,box-shadow,color,scale] duration-[var(--duration-standard),var(--duration-standard),var(--duration-standard),var(--duration-spring)] ease-[var(--ease-standard),var(--ease-standard),var(--ease-standard),var(--ease-spring)] motion-reduce:transition-none',
          discTone[status],
          clickable &&
            cn(
              discHover[status],
              'group-active/head:scale-92 motion-reduce:group-active/head:scale-100',
            ),
        )}
      >
        <AnimatePresence initial={false}>
          <Glyph key={kind} kind={kind} number={number} delay={glyphDelay} reduced={reduced} />
        </AnimatePresence>
      </span>
    </span>
  )
}

const statusText: Record<StepperStatus, string> = {
  complete: 'Completed',
  current: '',
  upcoming: 'Not started',
  error: 'Error',
}

export function Stepper({
  steps,
  current,
  orientation = 'horizontal',
  onStepSelect,
  details = 'all',
  compact = false,
  label = 'Progress',
  completeLabel = 'All steps complete',
  className,
}: StepperProps) {
  const reduced = useReducedMotion() ?? false
  const count = steps.length
  const active = Math.min(Math.max(Math.round(current), 0), count)
  // Remember where progress came from, so a jump across several steps fills or drains its connectors one after another.
  const [travel, setTravel] = useState({ to: active, from: active })
  if (travel.to !== active) setTravel({ to: active, from: travel.to })
  const from = travel.from
  const gap = motionTokens.stagger.line
  const delayAt = (index: number) => {
    if (reduced) return 0
    if (active > from) return index >= from && index < active ? (index - from) * gap : 0
    return index >= active && index < from ? (from - 1 - index) * gap : 0
  }
  const ringDelay = reduced ? 0 : Math.max(0, Math.abs(active - from) - 1) * gap + 0.12
  const interactive = Boolean(onStepSelect)
  const vertical = orientation === 'vertical'
  const done = active >= count
  const now = done ? undefined : steps[active]

  /**
   * Arrow keys move between the steps you can reach; Home and End jump to the first and the current
   * one.
   */
  function onKeyDown(event: KeyboardEvent<HTMLOListElement>) {
    const rtl = !vertical && getComputedStyle(event.currentTarget).direction === 'rtl'
    const back = ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'],
      ahead = ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight']
    if (![...back, ...ahead, 'Home', 'End'].includes(event.key)) return
    const targets = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-reachable]'),
    )
    const at = targets.indexOf(event.target as HTMLButtonElement)
    if (at === -1) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? targets.length - 1
          : back.includes(event.key)
            ? Math.max(0, at - 1)
            : Math.min(targets.length - 1, at + 1)
    targets[next]?.focus()
  }

  const Root = interactive ? 'nav' : 'div'
  // Buttons and spans share one head, so a chosen step keeps focus as it becomes the current one.
  const head = cn(
    'group/head m-0 grid cursor-default rounded-(--space-2) border-0 bg-none p-0 text-start text-inherit [-webkit-tap-highlight-color:transparent] focus-visible:[--focus-outline-offset:4px] data-clickable:cursor-pointer',
    vertical
      ? cn(
          'w-full items-start',
          compact
            ? 'grid-cols-(--marker) gap-x-0'
            : 'grid-cols-[var(--marker)_minmax(0,1fr)] gap-x-3',
        )
      : 'w-fit max-w-full justify-items-start gap-y-3',
  )
  return (
    <Root
      className={cn(
        'min-w-0 font-body tracking-body text-ink [--halo:4px] [--marker:1.75rem]',
        !vertical && '@container/stepper w-full',
        className,
      )}
      aria-label={label}
      role={interactive ? undefined : 'group'}
    >
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- delegated arrow-key navigation between the step buttons */}
      <ol
        className="m-0 grid list-none p-0"
        style={
          vertical
            ? undefined
            : {
                gridTemplateColumns:
                  count > 1 ? `repeat(${count - 1}, minmax(0, 1fr)) auto` : 'auto',
              }
        }
        onKeyDown={interactive ? onKeyDown : undefined}
      >
        {steps.map((step, index) => {
          const isCurrent = index === active
          const status: StepperStatus = step.error
            ? 'error'
            : index < active
              ? 'complete'
              : isCurrent
                ? 'current'
                : 'upcoming'
          const clickable = interactive && index < active
          const detail =
            step.error ?? (details === 'all' || isCurrent ? step.description : undefined)
          const kind: GlyphKind = step.error ? 'error' : index < active ? 'check' : 'number'
          const content: ReactNode = (
            <>
              <Marker
                number={index + 1}
                kind={kind}
                status={status}
                current={isCurrent}
                clickable={clickable}
                glyphDelay={delayAt(index)}
                ringDelay={ringDelay}
                reduced={reduced}
              />
              <span
                className={cn('grid min-w-0', compact ? srOnly : vertical ? 'pt-1' : srOnlyNarrow)}
              >
                <span
                  className={cn(
                    'block text-(length:--text-sm) leading-5 font-medium wrap-break-word transition-[color] duration-standard ease-standard motion-reduce:transition-none',
                    labelTone[status],
                    clickable && 'group-hover/head:text-ink',
                  )}
                >
                  {step.label}
                </span>
                {statusText[status] ? <span className={srOnly}>, {statusText[status]}</span> : null}
                <SwapText
                  text={detail}
                  className={step.error ? errorText : descriptionText}
                  reduced={reduced}
                />
              </span>
            </>
          )
          return (
            <li
              key={step.id}
              className={cn(
                'relative min-w-0',
                vertical ? (compact ? 'not-last:pb-6' : 'not-last:pb-5') : 'not-last:pe-4',
              )}
              data-status={status}
            >
              {index < count - 1 ? (
                <span
                  className={cn(
                    'pointer-events-none absolute overflow-hidden rounded-full bg-line',
                    vertical
                      ? 'inset-s-[calc(var(--marker)/2-1px)] top-[calc(var(--marker)+var(--halo)+2px)] bottom-[calc(var(--halo)+2px)] w-0.5'
                      : 'inset-x-[calc(var(--marker)+var(--halo)+var(--space-1))_calc(var(--halo)+var(--space-1))] top-[calc(var(--marker)/2-1px)] h-0.5',
                  )}
                  aria-hidden="true"
                >
                  <motion.span
                    key={orientation}
                    className={cn(
                      'absolute inset-0 rounded-[inherit] bg-accent',
                      vertical ? 'origin-top' : 'origin-left rtl:origin-right',
                    )}
                    initial={false}
                    animate={
                      vertical
                        ? { scaleY: index < active ? 1 : 0 }
                        : { scaleX: index < active ? 1 : 0 }
                    }
                    transition={
                      reduced ? still : { ...motionTokens.spring.smooth, delay: delayAt(index) }
                    }
                  />
                </span>
              ) : null}
              {interactive ? (
                <button
                  type="button"
                  className={head}
                  data-clickable={clickable || undefined}
                  data-reachable={index <= active || undefined}
                  aria-current={isCurrent ? 'step' : undefined}
                  aria-disabled={clickable ? undefined : true}
                  tabIndex={clickable ? undefined : -1}
                  onClick={clickable ? () => onStepSelect?.(index) : undefined}
                >
                  {content}
                </button>
              ) : (
                <span className={head} aria-current={isCurrent ? 'step' : undefined}>
                  {content}
                </span>
              )}
            </li>
          )
        })}
      </ol>
      {vertical ? null : (
        <span
          className={cn('mt-3 hidden', compact ? 'grid' : '@max-[30rem]/stepper:grid')}
          aria-hidden="true"
        >
          <SwapText
            text={now?.label ?? completeLabel}
            className="block text-(length:--text-sm) leading-5 font-medium text-ink"
            reduced={reduced}
          />
          <SwapText
            text={now?.error ?? now?.description}
            className={now?.error ? errorText : descriptionText}
            reduced={reduced}
          />
        </span>
      )}
      <span className={srOnly} aria-live="polite">
        {now ? `Step ${active + 1} of ${count}: ${now.label}` : completeLabel}
      </span>
    </Root>
  )
}

export default Stepper
