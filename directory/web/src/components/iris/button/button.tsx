'use client'

import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useReducedMotion,
} from 'motion/react'
import type { TargetAndTransition, Variants } from 'motion/react'
import { forwardRef, isValidElement, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { ButtonHTMLAttributes, ReactNode, Ref, RefObject } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { ProvidedLink } from '../lib/provider'
import type { LinkProps } from '../lib/provider'
import { cn } from '../lib/utils'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'quiet' | 'success' | 'danger'
export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

/* Hover answers only where it means something (`not-disabled:`, which also matches the link form; `enabled:` never
   matches an anchor); a disabled outlined button keeps its shape and fades its label, so it still reads as a button that
   is off. Press feedback is colour as well as scale, so menu triggers (which never scale) still answer the finger. */
const variants: Record<ButtonVariant, string> = {
  primary:
    'border-accent-ink bg-accent-ink text-on-accent not-disabled:hover:brightness-95 not-disabled:hover:shadow-resting dark:border-accent dark:bg-accent dark:not-disabled:hover:border-accent-ink dark:not-disabled:hover:bg-accent-ink dark:not-disabled:hover:brightness-100 not-disabled:active:opacity-90',
  secondary:
    'border-line bg-surface text-ink not-disabled:hover:bg-hover not-disabled:hover:shadow-resting not-disabled:active:bg-hover disabled:bg-hover disabled:text-ink-3 disabled:opacity-100',
  ghost:
    'bg-transparent text-ink-2 not-disabled:hover:bg-hover not-disabled:hover:text-ink not-disabled:active:bg-hover not-disabled:active:text-ink disabled:text-ink-3 disabled:opacity-100',
  quiet:
    'bg-transparent text-ink not-disabled:hover:bg-hover not-disabled:active:bg-hover-2 disabled:text-ink-3 disabled:opacity-100',
  success:
    'border-green bg-green text-on-status not-disabled:hover:brightness-95 not-disabled:active:brightness-90',
  danger:
    'border-line bg-surface text-red not-disabled:hover:border-red not-disabled:hover:bg-hover not-disabled:active:border-red not-disabled:active:bg-hover disabled:bg-hover disabled:text-[color-mix(in_oklab,var(--red)_55%,var(--hover))] disabled:opacity-100',
}
const sizes: Record<ButtonSize, string> = {
  xs: 'min-h-7 gap-1 px-2.5 text-xs',
  sm: 'min-h-control-sm px-3',
  md: 'min-h-control-md',
  lg: 'min-h-control-lg px-5',
}
/** An icon-only button is as wide as it is tall, so the pill becomes a circle. */
const circles: Record<ButtonSize, string> = {
  xs: 'w-7 px-0',
  sm: 'w-control-sm px-0',
  md: 'w-control-md px-0',
  lg: 'w-control-lg px-0',
}

/** Handlers Motion defines with its own signatures. */
type MotionHandlers = 'onDrag' | 'onDragEnd' | 'onDragStart' | 'onAnimationStart'

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, MotionHandlers> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  href?: undefined
}

/**
 * The link form. With an `href`, Button renders the app's link component (next/link or any other
 * set on IrisProvider, a plain anchor without one) and takes anchor attributes. A link cannot be
 * disabled or loading: render a button for an action that can.
 */
export interface ButtonLinkProps extends Omit<LinkProps, MotionHandlers | 'ref'> {
  variant?: ButtonVariant
  size?: ButtonSize
}

const MotionLink = motion.create(ProvidedLink)

/**
 * Icon buttons press a little deeper, wide buttons a little less, so every size reads as the same
 * push.
 */
const pressVariants: Variants = {
  pressed: (button: RefObject<HTMLElement | null>) => {
    const width = button.current?.offsetWidth ?? 0
    return {
      scale: width > 220 ? 0.985 : width && width <= 48 ? 0.96 : 0.97,
      transition: {
        duration: motionTokens.duration.instant,
        ease: [...motionTokens.ease.standard],
      },
    }
  },
}

const rest: TargetAndTransition = { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }
/** Text rises about .3em out of a soft blur; the outgoing label lifts away a little faster. */
const textIn: TargetAndTransition = {
  opacity: 0,
  y: 4,
  filter: `blur(${motionTokens.blur.soft}px)`,
}
const textOut: TargetAndTransition = {
  opacity: 0,
  y: -3,
  filter: `blur(${motionTokens.blur.soft}px)`,
  transition: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] },
}
const iconIn: TargetAndTransition = {
  opacity: 0,
  scale: 0.6,
  filter: `blur(${motionTokens.blur.subtle}px)`,
}
const iconOut: TargetAndTransition = {
  opacity: 0,
  scale: 0.6,
  filter: `blur(${motionTokens.blur.subtle}px)`,
  transition: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.standard] },
}
const fadeIn: TargetAndTransition = { ...rest, opacity: 0 }
const fadeOut: TargetAndTransition = {
  opacity: 0,
  transition: { duration: motionTokens.duration.instant },
}
/** Scale rides the spring; opacity and blur tween so blur never overshoots below zero. */
const iconEnter = {
  ...motionTokens.spring.snappy,
  opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] },
  filter: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] },
} as const

/**
 * A key for the label content: text plus element names, so a new label or icon crossfades while
 * prop-only updates stay in place.
 */
function labelKey(node: ReactNode): string {
  if (node == null || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint')
    return String(node)
  if (Array.isArray(node)) return node.map(labelKey).join('')
  if (!isValidElement(node)) return ''
  const type = node.type as string | { displayName?: string; name?: string }
  return `<${typeof type === 'string' ? type : (type?.displayName ?? type?.name ?? '')}>${labelKey((node.props as { children?: ReactNode }).children)}`
}

/**
 * Springs the slot to the natural width of the incoming label when it changes, so a new label never
 * snaps the button's size. The outgoing label is popped out of flow at once, so it never holds the
 * old width. Other resizes (a late web font, a parent reflow) jump straight to the new width, so
 * nothing wobbles on first paint.
 */
function useMorphWidth(content: RefObject<HTMLElement | null>, key: string, reduced: boolean) {
  const width = useMotionValue<number | 'auto'>('auto')
  const lastKey = useRef(key),
    armedUntil = useRef(0)
  useLayoutEffect(() => {
    if (lastKey.current === key) return
    lastKey.current = key
    armedUntil.current = performance.now() + 700
  }, [key])
  useEffect(() => {
    const node = content.current,
      slot = node?.parentElement
    if (!node || !slot || typeof ResizeObserver === 'undefined') return
    let measured = false
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      const next = entry.contentRect.width
      if (!next || !measured || reduced || performance.now() > armedUntil.current) {
        measured = next > 0
        width.jump(next || 'auto')
        delete slot.dataset.morphing
        return
      }
      slot.dataset.morphing = ''
      animate(width, next, {
        ...motionTokens.spring.morph,
        onComplete: () => {
          delete slot.dataset.morphing
        },
      })
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [content, reduced, width])
  return width
}

function LabelPhase({
  children,
  icon,
  reduced,
  ref,
}: {
  children: ReactNode
  icon: boolean
  reduced: boolean
  ref?: Ref<HTMLSpanElement>
}) {
  const present = useIsPresent()
  return (
    <motion.span
      ref={ref}
      className="inline-flex items-center justify-center gap-2 whitespace-nowrap [&_svg]:flex-none"
      aria-hidden={present ? undefined : true}
      initial={reduced ? fadeIn : icon ? iconIn : textIn}
      animate={rest}
      exit={reduced ? fadeOut : icon ? iconOut : textOut}
      transition={
        reduced
          ? { duration: motionTokens.duration.instant }
          : icon
            ? iconEnter
            : { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] }
      }
    >
      {children}
    </motion.span>
  )
}

export const Button = forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps | ButtonLinkProps
>(function Button({ className, variant = 'primary', size = 'md', children, ...props }, ref) {
  const reduceMotion = useReducedMotion() ?? false
  const buttonRef = useRef<HTMLButtonElement | HTMLAnchorElement | null>(null)
  const contentRef = useRef<HTMLSpanElement>(null)
  const key = labelKey(children)
  const iconOnly = key !== '' && !/\S/.test(key.replace(/<[^>]*>/g, ''))
  const width = useMorphWidth(contentRef, key, reduceMotion)
  const setRefs = useCallback(
    (node: HTMLButtonElement | HTMLAnchorElement | null) => {
      buttonRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )
  // A trigger that anchors a menu, popover, or dialog keeps its rect still while pressed, so the layer never measures a scaled anchor.
  // Base UI triggers (render) pass aria-haspopup, or data-popup-open while open, through; the stylesheet repeats the guard.
  const popup = props['aria-haspopup']
  const anchorsLayer =
    (popup !== undefined && popup !== false && popup !== 'false') ||
    props.role === 'combobox' ||
    (props as Record<string, unknown>)['data-popup-open'] !== undefined
  const loading = props.href === undefined && props.loading === true
  const still =
    reduceMotion ||
    anchorsLayer ||
    loading ||
    props['aria-disabled'] === true ||
    props['aria-disabled'] === 'true'
  // Press scale is driven by Motion (whileTap) alone, so transform never gets a CSS transition. Anchors of floating layers
  // never scale: Base UI opens on mousedown and would measure a shrunken trigger.
  const classes = cn(
    'relative inline-flex items-center justify-center gap-2 rounded-button border border-transparent px-4 text-sm leading-body font-medium whitespace-nowrap no-underline [-webkit-tap-highlight-color:transparent]',
    'transition-[color,background-color,border-color,opacity,box-shadow] duration-fast ease-standard motion-reduce:transition-none',
    'disabled:cursor-not-allowed disabled:opacity-52 aria-busy:cursor-progress [[aria-haspopup]:not([aria-haspopup=false]),[data-popup-open],[role=combobox]]:transform-none!',
    variants[variant],
    sizes[size],
    iconOnly && circles[size],
    className,
  )
  const label = (
    <>
      <AnimatePresence initial={false}>
        {loading ? (
          <motion.span
            key="loader"
            className="absolute top-1/2 left-1/2 -m-2 grid size-4"
            aria-hidden="true"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={reduceMotion ? fadeOut : { ...iconOut, scale: 0.8 }}
            transition={reduceMotion ? { duration: motionTokens.duration.instant } : iconEnter}
          >
            <span className="animate-[spin_.7s_linear_infinite] rounded-full border-[1.5px] border-current border-r-transparent motion-reduce:animate-none" />
          </motion.span>
        ) : null}
      </AnimatePresence>
      {/* The slot's width follows the incoming label on a spring; while it morphs, the outgoing label pops out of flow and the slot clips it. */}
      <motion.span
        className={cn(
          'relative inline-flex min-w-0 items-center justify-center transition-opacity duration-fast ease-standard data-morphing:[clip-path:inset(-50%_calc(var(--space-3)*-1))] motion-reduce:duration-instant motion-reduce:ease-linear',
          loading && 'opacity-0',
        )}
        style={{ width }}
      >
        <span ref={contentRef} className="inline-flex flex-none items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            <LabelPhase key={key} icon={iconOnly} reduced={reduceMotion}>
              {children}
            </LabelPhase>
          </AnimatePresence>
        </span>
      </motion.span>
    </>
  )

  if (props.href !== undefined)
    return (
      <MotionLink
        ref={setRefs}
        className={classes}
        custom={buttonRef}
        variants={pressVariants}
        whileTap={still ? undefined : 'pressed'}
        transition={motionTokens.spring.snappy}
        {...props}
      >
        {label}
      </MotionLink>
    )

  const { loading: _, href, disabled, onClick, ...buttonProps } = props
  return (
    <motion.button
      ref={setRefs}
      tabIndex={buttonProps.tabIndex ?? 0}
      className={classes}
      disabled={disabled}
      aria-busy={loading || undefined}
      custom={buttonRef}
      variants={pressVariants}
      whileTap={still || disabled ? undefined : 'pressed'}
      transition={motionTokens.spring.snappy}
      {...buttonProps}
      // Loading keeps the button focusable (a disabled button would drop keyboard focus mid-action) and swallows presses instead.
      aria-disabled={loading || buttonProps['aria-disabled'] || undefined}
      onClick={loading ? (event) => event.preventDefault() : onClick}
    >
      {label}
    </motion.button>
  )
})

Button.displayName = 'Button'

export default Button
