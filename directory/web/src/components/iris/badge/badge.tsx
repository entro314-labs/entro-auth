'use client'

import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import type {
  AnimationPlaybackControls,
  HTMLMotionProps,
  TargetAndTransition,
  Transition,
} from 'motion/react'
import { isValidElement, useEffect, useLayoutEffect, useRef } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

export type BadgeTone = 'neutral' | 'success' | 'info' | 'warning' | 'danger'
export type BadgeSize = 'sm' | 'md'
export type BadgeVariant = 'outline' | 'soft' | 'solid'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
  size?: BadgeSize
  /** `outline` is a tinted pill with a tinted edge, `soft` a borderless tint, `solid` a full fill. */
  variant?: BadgeVariant
  icon?: ReactNode
}

/**
 * Each tone tints its border and fill from one colour, which the hover state and the icon also read
 * as `--badge-color`.
 */
const outline: Record<BadgeTone, string> = {
  neutral: 'border-line bg-hover text-ink-2 [--badge-color:var(--ink-2)]',
  success:
    'border-[color-mix(in_oklab,var(--green)_25%,var(--line))] bg-[color-mix(in_oklab,var(--green)_10%,var(--surface))] text-green [--badge-color:var(--green)]',
  info: 'border-[color-mix(in_oklab,var(--accent)_24%,var(--line))] bg-accent-tint text-accent-ink [--badge-color:var(--accent)]',
  warning:
    'border-[color-mix(in_oklab,var(--orange)_27%,var(--line))] bg-[color-mix(in_oklab,var(--orange)_11%,var(--surface))] text-orange [--badge-color:var(--orange)]',
  danger:
    'border-[color-mix(in_oklab,var(--red)_26%,var(--line))] bg-[color-mix(in_oklab,var(--red)_10%,var(--surface))] text-red [--badge-color:var(--red)]',
}
/** Soft drops the edge and tints the fill from the tone, with the label a step darker than the tone. */
const soft: Record<BadgeTone, string> = {
  neutral: 'border-transparent bg-hover-2 text-ink-2 [--badge-color:var(--ink-2)]',
  success:
    'border-transparent bg-[color-mix(in_oklab,var(--green)_15%,transparent)] text-[color-mix(in_oklab,var(--green)_72%,var(--ink))] [--badge-color:var(--green)]',
  info: 'border-transparent bg-[color-mix(in_oklab,var(--accent)_15%,transparent)] text-[color-mix(in_oklab,var(--accent)_72%,var(--ink))] [--badge-color:var(--accent)]',
  warning:
    'border-transparent bg-[color-mix(in_oklab,var(--orange)_15%,transparent)] text-[color-mix(in_oklab,var(--orange)_72%,var(--ink))] [--badge-color:var(--orange)]',
  danger:
    'border-transparent bg-[color-mix(in_oklab,var(--red)_15%,transparent)] text-[color-mix(in_oklab,var(--red)_72%,var(--ink))] [--badge-color:var(--red)]',
}
/**
 * Solid fills with the tone; its icon takes the label colour. Warning keeps dark text, which white
 * cannot reach on orange.
 */
const solid: Record<BadgeTone, string> = {
  neutral: 'border-ink bg-ink text-page',
  success: 'border-green bg-green text-on-status',
  info: 'border-accent bg-accent text-on-accent',
  warning: 'border-orange bg-orange text-ink',
  danger: 'border-red bg-red text-on-status',
}
const sizes: Record<BadgeSize, string> = {
  sm: 'min-h-[22px] px-2 text-caption/none',
  md: 'text-xs/none',
}

const exitFast: Transition = {
  duration: motionTokens.duration.fast,
  ease: [...motionTokens.ease.standard],
}
const textIn: TargetAndTransition = {
  opacity: 0,
  y: '0.3em',
  filter: `blur(${motionTokens.blur.soft}px)`,
}
const textOut: TargetAndTransition = {
  opacity: 0,
  y: '-0.3em',
  filter: `blur(${motionTokens.blur.subtle}px)`,
  transition: exitFast,
}
const iconIn: TargetAndTransition = {
  opacity: 0,
  scale: 0.6,
  filter: `blur(${motionTokens.blur.subtle}px)`,
}
const shown: TargetAndTransition = { opacity: 1, y: '0em', scale: 1, filter: 'blur(0px)' }
const fadeOnly: TargetAndTransition = {
  opacity: 0,
  transition: { duration: motionTokens.duration.instant },
}

/** Outgoing copies are hidden from assistive tech while they fade, so only the current text is read. */
function Swap(props: HTMLMotionProps<'span'>) {
  const present = useIsPresent()
  return <motion.span {...props} aria-hidden={present ? props['aria-hidden'] : true} />
}

/** A new icon component crossfades in; re-rendering the same icon stays still. */
function iconKey(icon: ReactNode) {
  if (!isValidElement(icon)) return 'icon'
  const type = icon.type as string | { displayName?: string; name?: string }
  return typeof type === 'string' ? type : (type.displayName ?? type.name ?? 'icon')
}

export function Badge({
  tone = 'neutral',
  size = 'md',
  variant = 'outline',
  icon,
  className,
  children,
  ...props
}: BadgeProps) {
  const reduce = useReducedMotion()
  const text =
    typeof children === 'string' || typeof children === 'number' ? String(children) : null
  const glyphKey = icon ? iconKey(icon) : ''
  const body = useRef<HTMLSpanElement>(null)
  const content = useRef<HTMLSpanElement>(null)
  // Width stays auto at rest. Only a new label or icon springs it from the old size to the new one; passive reflows (a font swap, a hidden parent) follow instantly.
  const width = useMotionValue<number | 'auto'>('auto')
  const changedAt = useRef(0)
  useLayoutEffect(() => {
    changedAt.current = performance.now()
  }, [text, glyphKey])
  useEffect(() => {
    const node = content.current
    if (!node || typeof ResizeObserver === 'undefined') return
    let last: number | undefined
    let controls: AnimationPlaybackControls | undefined
    const settle = () => {
      width.jump('auto')
      if (body.current) body.current.style.width = 'auto'
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const next = entry.borderBoxSize?.[0]?.inlineSize ?? node.offsetWidth
      const current = width.get()
      const from = typeof current === 'number' ? current : last
      last = next
      controls?.stop()
      if (
        reduce ||
        from === undefined ||
        from === next ||
        performance.now() - changedAt.current > 120
      ) {
        settle()
        return
      }
      // Pin the old width before this frame paints, then spring to the new one.
      if (body.current) body.current.style.width = `${from}px`
      controls = animate(width, [from, next], { ...motionTokens.spring.morph, onComplete: settle })
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      controls?.stop()
    }
  }, [width, reduce])
  const enter: Transition = reduce
    ? { duration: motionTokens.duration.instant }
    : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] }
  // Clip keeps the inline baseline while the pill morphs around swapped text.
  const classes = cn(
    'inline-flex min-h-[26px] items-center overflow-clip rounded-full border px-2.5 text-xs/none font-medium tracking-body whitespace-nowrap transition-[border-color,background-color,color] duration-standard ease-standard motion-reduce:duration-instant',
    variant === 'outline' &&
      'hover:border-[color-mix(in_oklab,var(--badge-color)_32%,var(--line))] hover:bg-[color-mix(in_oklab,var(--badge-color)_10%,var(--surface))]',
    variant === 'soft' ? soft[tone] : variant === 'solid' ? solid[tone] : outline[tone],
    sizes[size],
    className,
  )
  // The pill follows its content: text and icon swap in place while the width springs to the new size.
  return (
    <span {...props} className={classes}>
      <motion.span ref={body} className="block" style={{ width }}>
        <span
          ref={content}
          className={cn(
            'relative inline-flex w-max items-center',
            size === 'sm' ? 'gap-1' : 'gap-[5px]',
          )}
        >
          {icon ? (
            <span
              className={cn(
                'relative inline-flex flex-none items-center justify-center leading-none',
                variant !== 'solid' && 'text-(--badge-color)',
              )}
              aria-hidden="true"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                <Swap
                  key={glyphKey}
                  className="relative inline-flex items-center"
                  initial={reduce ? { opacity: 0 } : iconIn}
                  animate={shown}
                  exit={reduce ? fadeOnly : { ...iconIn, transition: exitFast }}
                  transition={reduce ? enter : motionTokens.spring.snappy}
                >
                  {icon}
                </Swap>
              </AnimatePresence>
            </span>
          ) : null}
          {text === null ? (
            children
          ) : (
            <span className="relative inline-flex items-center">
              <AnimatePresence mode="popLayout" initial={false}>
                <Swap
                  key={text}
                  className="block"
                  initial={reduce ? { opacity: 0 } : textIn}
                  animate={shown}
                  exit={reduce ? fadeOnly : textOut}
                  transition={enter}
                >
                  {text}
                </Swap>
              </AnimatePresence>
            </span>
          )}
        </span>
      </motion.span>
    </span>
  )
}

export default Badge
