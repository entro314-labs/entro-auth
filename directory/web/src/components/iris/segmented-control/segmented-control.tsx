'use client'

import { LayoutGroup, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

export interface Segment {
  value: string
  label: string
  /** Optional content after the label, such as a badge. */ accessory?: ReactNode
  /**
   * Drawn in place of the label, which then names the segment for assistive tech and as its
   * tooltip.
   */
  icon?: ReactNode
}
export interface SegmentedControlProps {
  options: Segment[]
  value: string
  onValueChange: (value: string) => void
  label?: string
  /**
   * Called when the pointer or focus reaches an option, before it is chosen. Use it to start
   * loading what that option shows.
   */
  onOptionIntent?: (value: string) => void
  /** `sm` makes the whole control 32px tall (`control-height-sm`), for toolbars. */
  size?: 'sm' | 'md'
  className?: string
}

export default function SegmentedControl({
  options,
  value,
  onValueChange,
  label,
  onOptionIntent,
  size = 'md',
  className,
}: SegmentedControlProps) {
  const id = useId()
  const reduced = useReducedMotion()
  const track = useRef<HTMLDivElement>(null)

  // When the options are wider than the container, the track scrolls inside itself. Edges fade only on the side with more to see.
  useLayoutEffect(() => {
    const node = track.current
    if (!node) return
    const edges = () => {
      const rest = node.scrollWidth - node.clientWidth - node.scrollLeft
      node.toggleAttribute('data-fade-start', node.scrollLeft > 1)
      node.toggleAttribute('data-fade-end', rest > 1)
    }
    edges()
    node.addEventListener('scroll', edges, { passive: true })
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(edges)
    observer?.observe(node)
    return () => {
      node.removeEventListener('scroll', edges)
      observer?.disconnect()
    }
  }, [options.length])

  // The selected option is always scrolled fully into view, with a little room so it clears the fade.
  const first = useRef(true)
  useEffect(() => {
    const node = track.current
    const button = node?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!node || !button || node.scrollWidth <= node.clientWidth) {
      first.current = false
      return
    }
    const room = 20,
      start = button.offsetLeft - room,
      end = button.offsetLeft + button.offsetWidth + room - node.clientWidth
    const left = node.scrollLeft > start ? start : node.scrollLeft < end ? end : node.scrollLeft
    if (left !== node.scrollLeft)
      node.scrollTo({
        left: Math.max(0, left),
        behavior: first.current || reduced ? 'auto' : 'smooth',
      })
    first.current = false
  }, [value, reduced])

  // Arrow keys, Home and End move the selection like a tab list; only the selected option is a tab stop.
  const selectedIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  )
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const last = options.length - 1
    const target =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? selectedIndex === last
          ? 0
          : selectedIndex + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? selectedIndex === 0
            ? last
            : selectedIndex - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : -1
    if (target < 0 || !options[target]) return
    event.preventDefault()
    onValueChange(options[target].value)
    track.current
      ?.querySelector<HTMLElement>(`[data-value="${CSS.escape(options[target].value)}"]`)
      ?.focus({ preventScroll: true })
  }

  // The frame can shrink below its content inside flex and grid parents; the track then scrolls inside it. The track owns the
  // stacking context so the gliding highlight passes under every label, not over earlier ones.
  return (
    <div
      className={cn(
        'inline-flex max-w-full min-w-0 shrink rounded-button border border-line bg-hover',
        className,
      )}
      role="group"
      aria-label={label}
    >
      <LayoutGroup id={id}>
        <motion.div
          ref={track}
          layoutScroll
          className="isolate flex min-w-0 scrollbar-none gap-0.5 overflow-x-auto overscroll-x-contain rounded-[inherit] mask-[linear-gradient(to_right,transparent,#000_var(--fade-start),#000_calc(100%-var(--fade-end)),transparent)] p-[3px] [--fade-end:0px] [--fade-start:0px] data-fade-end:[--fade-end:20px] data-fade-start:[--fade-start:20px] [&::-webkit-scrollbar]:hidden"
        >
          {options.map((option, index) => (
            <button
              key={option.value}
              id={`${id}-${option.value}`}
              className={cn(
                'relative flex-none cursor-pointer rounded-button border-0 bg-transparent text-sm/[inherit] font-medium whitespace-nowrap text-ink-3 transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] hover:text-ink active:text-ink aria-pressed:text-ink motion-reduce:transition-none',
                // `sm`: 24px segments in the 3px padding and the hairline make a 32px control.
                size === 'sm' ? 'min-h-6' : 'min-h-control-sm',
                option.icon ? (size === 'sm' ? 'px-2' : 'px-2.5') : 'px-3 max-[380px]:px-2.5',
              )}
              aria-label={option.icon ? option.label : undefined}
              title={option.icon ? option.label : undefined}
              type="button"
              data-value={option.value}
              aria-pressed={value === option.value}
              tabIndex={index === selectedIndex ? 0 : -1}
              onClick={() => onValueChange(option.value)}
              onKeyDown={onKeyDown}
              onPointerEnter={onOptionIntent ? () => onOptionIntent(option.value) : undefined}
              onFocus={onOptionIntent ? () => onOptionIntent(option.value) : undefined}
            >
              {value === option.value && (
                <motion.span
                  className="absolute inset-0 -z-1 rounded-[inherit] border border-line bg-surface shadow-resting"
                  layoutId="selection"
                  layoutDependency={value}
                  transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
                  aria-hidden="true"
                />
              )}
              <span className="relative z-1 inline-flex items-center gap-1.5">
                {option.icon ?? option.label}
                {option.accessory}
              </span>
            </button>
          ))}
        </motion.div>
      </LayoutGroup>
    </div>
  )
}
