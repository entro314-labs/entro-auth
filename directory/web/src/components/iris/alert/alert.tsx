'use client'

import {
  Check,
  Info as InfoCircle,
  TriangleAlert as WarningTriangle,
  CircleX as XmarkCircle,
  X,
} from 'lucide-react'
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
  MotionProps,
  TargetAndTransition,
  Transition,
} from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { HTMLAttributes, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'
import { Button } from '../button/button'

export type AlertTone = 'info' | 'success' | 'warning' | 'danger'
export interface AlertProps extends HTMLAttributes<HTMLDivElement> {
  tone?: AlertTone
  title: string
  children?: ReactNode
  /** Controls presence. Hiding the alert collapses its height and fades it out. */
  open?: boolean
  /** Shows a dismiss button. An uncontrolled alert collapses first, then calls this. */
  onDismiss?: () => void
  /** The dismiss button's name, before the title: "Dismiss: {title}". */
  dismissLabel?: string
}
type AlertBoxProps = Omit<AlertProps, 'open'> & { reduce: boolean | null; animateIcon?: boolean }

const icons = { info: InfoCircle, success: Check, warning: WarningTriangle, danger: XmarkCircle }
const toneIcon = {
  info: 'text-accent',
  success: 'text-green',
  warning: 'text-orange',
  danger: 'text-red',
} as const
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
const fadeOut: TargetAndTransition = {
  opacity: 0,
  transition: { duration: motionTokens.duration.instant },
}

/**
 * Outgoing copies are hidden from assistive tech while they fade, so the live region reads only the
 * current text.
 */
function Swap(props: HTMLMotionProps<'span'>) {
  const present = useIsPresent()
  return <motion.span {...props} aria-hidden={present ? props['aria-hidden'] : true} />
}

/**
 * Follows its content height. After `morphKey` changes, the height springs from the old size to the
 * new one and then returns to auto, so passive reflows (a resize, a font swap) follow instantly. It
 * clips only while moving, so focus rings stay visible at rest.
 */
function HeightFrame({
  className,
  reduce,
  morphKey,
  children,
}: {
  className?: string
  reduce: boolean | null
  morphKey: string
  children: ReactNode
}) {
  const frame = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const height = useMotionValue<number | 'auto'>('auto')
  const changedAt = useRef(0)
  useLayoutEffect(() => {
    changedAt.current = performance.now()
  }, [morphKey])
  useEffect(() => {
    const node = content.current
    if (!node || typeof ResizeObserver === 'undefined') return
    let last: number | undefined
    let controls: AnimationPlaybackControls | undefined
    const settle = () => {
      height.jump('auto')
      if (frame.current) Object.assign(frame.current.style, { overflow: '', height: 'auto' })
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const next = entry.borderBoxSize?.[0]?.blockSize ?? node.offsetHeight
      const current = height.get()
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
      // Pin the old height before this frame paints, then spring to the new one.
      if (frame.current)
        Object.assign(frame.current.style, { overflow: 'hidden', height: `${from}px` })
      controls = animate(height, [from, next], {
        ...motionTokens.spring.smooth,
        onComplete: settle,
      })
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      controls?.stop()
    }
  }, [height, reduce])
  return (
    <motion.div ref={frame} className={className} style={{ height }}>
      <div ref={content} className="relative">
        {children}
      </div>
    </motion.div>
  )
}

function AlertBox({
  tone = 'info',
  title,
  children,
  className,
  reduce,
  onDismiss,
  dismissLabel = 'Dismiss',
  animateIcon = false,
  ...props
}: AlertBoxProps) {
  const Icon = icons[tone]
  const text =
    typeof children === 'string' || typeof children === 'number' ? String(children) : null
  const hasDetails =
    children !== undefined && children !== null && children !== false && children !== ''
  const enter: Transition = reduce
    ? { duration: motionTokens.duration.instant }
    : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] }
  const swap: MotionProps = {
    initial: reduce ? { opacity: 0 } : textIn,
    animate: shown,
    exit: reduce ? fadeOut : textOut,
    transition: enter,
  }
  return (
    <div
      {...props}
      className={cn(
        'flex items-start gap-3 rounded-control border border-line bg-surface p-4 shadow-resting',
        className,
      )}
      role={tone === 'danger' ? 'alert' : 'status'}
    >
      {/* A new tone morphs its icon in place; a newly shown alert gives the icon a small settle. */}
      <motion.span
        className={cn(
          'relative mt-px grid size-[18px] flex-[0_0_auto] place-items-center [&_svg]:block',
          toneIcon[tone],
        )}
        initial={animateIcon && !reduce ? iconIn : false}
        animate={shown}
        transition={motionTokens.spring.snappy}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <Swap
            key={tone}
            className="relative grid flex-[0_0_auto] place-items-center"
            initial={reduce ? { opacity: 0 } : iconIn}
            animate={shown}
            exit={reduce ? fadeOut : { ...iconIn, transition: exitFast }}
            transition={reduce ? enter : motionTokens.spring.snappy}
          >
            <Icon width={18} height={18} aria-hidden="true" />
          </Swap>
        </AnimatePresence>
      </motion.span>
      {/* The copy column follows its content height, so longer or shorter messages never snap the alert. */}
      <HeightFrame
        className="min-w-0 flex-1"
        reduce={reduce}
        morphKey={`${title}\n${hasDetails}\n${text ?? ''}`}
      >
        <strong className="relative block text-(length:--text-sm) font-medium">
          <AnimatePresence mode="popLayout" initial={false}>
            <Swap key={title} className="block" {...swap}>
              {title}
            </Swap>
          </AnimatePresence>
        </strong>
        <AnimatePresence mode="popLayout" initial={false}>
          {hasDetails && (
            // A div, so the details can hold lists, buttons and other blocks a paragraph cannot.
            <motion.div
              key="details"
              className="relative mt-1 text-(length:--text-xs) text-pretty text-ink-2"
              {...swap}
            >
              {text === null ? (
                children
              ) : (
                <AnimatePresence mode="popLayout" initial={false}>
                  <Swap key={text} className="block" {...swap}>
                    {text}
                  </Swap>
                </AnimatePresence>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </HeightFrame>
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          className="my-[-5px] mr-[-6px] flex-[0_0_auto] text-ink-3"
          aria-label={`${dismissLabel}: ${title}`}
          onClick={onDismiss}
        >
          <X width={16} height={16} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      )}
    </div>
  )
}

export function Alert({ open, onDismiss, ...props }: AlertProps) {
  const reduce = useReducedMotion()
  const [dismissed, setDismissed] = useState(false)
  const shell = useRef<HTMLDivElement>(null)
  const setClip = (value: string) => {
    if (shell.current) shell.current.style.overflow = value
  }
  if (open === undefined && !onDismiss) return <AlertBox {...props} reduce={reduce} />
  const isOpen = open ?? !dismissed
  const dismiss = onDismiss && (() => (open === undefined ? setDismissed(true) : onDismiss()))
  const presence: Transition = reduce
    ? { duration: 0 }
    : {
        height: motionTokens.spring.smooth,
        opacity: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] },
      }
  const exit: TargetAndTransition = {
    height: 0,
    opacity: 0,
    transition: reduce
      ? { duration: 0 }
      : { height: motionTokens.spring.smooth, opacity: exitFast },
  }
  // Presence collapses the height with the fade, so the content below closes the gap instead of jumping.
  return (
    <AnimatePresence
      initial={false}
      onExitComplete={() => {
        if (open === undefined) onDismiss?.()
      }}
    >
      {isOpen && (
        <motion.div
          key="alert"
          className="min-w-0"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={exit}
          transition={presence}
          ref={shell}
          onAnimationStart={() => setClip('hidden')}
          onAnimationComplete={() => setClip('')}
        >
          <AlertBox {...props} reduce={reduce} onDismiss={dismiss} animateIcon />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export default Alert
