'use client'

import { ArrowRight, ChevronDown } from 'lucide-react'
import { AnimatePresence, LayoutGroup, motion, useIsPresent, useReducedMotion } from 'motion/react'
import type { Transition, Variants } from 'motion/react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type {
  HTMLAttributes,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { ProvidedImage, ProvidedLink } from '../lib/provider'
import { usePointerFocus } from '../lib/use-pointer-focus'
import { cn } from '../lib/utils'

/** One destination inside a panel. */
export interface NavigationMenuLink {
  label: string
  /** One short line under the label. */
  description?: string
  /** A plain decorative icon beside the label. */
  icon?: ReactNode
  href?: string
}

/** A card beside the links in a panel. */
export interface NavigationMenuFeature {
  title: string
  description?: string
  href?: string
  image?: { src: string; alt: string }
}

/** A top level destination. With `links` (and `panels`) it opens a panel; otherwise it is a link. */
export interface NavigationMenuItem {
  /** Stable value, also used for `current`. */
  value: string
  label: string
  href?: string
  links?: NavigationMenuLink[]
  feature?: NavigationMenuFeature
}

/** What `onNavigate` receives. */
export interface NavigationDestination {
  label: string
  href?: string
  /** The top level item the destination belongs to. */
  section?: string
}

export interface NavigationMenuProps {
  items: NavigationMenuItem[]
  /** Value of the item that holds the current page (controlled). */
  current?: string
  /** Initial current item when uncontrolled. */
  defaultCurrent?: string
  /** Called when a destination inside an item is chosen, with that item's value. */
  onCurrentChange?: (value: string) => void
  /** Called for every destination: items and panel links. */
  onNavigate?: (destination: NavigationDestination) => void
  /** Items with links open panels. Off, every item is a plain link. Defaults to true. */
  panels?: boolean
  /**
   * `line` marks the current item with an underline and a hover pill; `capsule` sets the items in a
   * quiet tray.
   */
  appearance?: 'line' | 'capsule'
  /** Called when a panel opens or closes, so a header can turn solid while one is open. */
  onOpenChange?: (open: boolean) => void
  /** Accessible name of the navigation landmark. */
  label?: string
  className?: string
  /**
   * Classes for the panel. It is placed under the bar against the nearest positioned ancestor and
   * spans it by default (`inset-x-0`).
   */
  panelClassName?: string
}

type Bezier = [number, number, number, number]
const enter = [...motionTokens.ease.enter] as Bezier
const standard = [...motionTokens.ease.standard] as Bezier
/**
 * Duration based springs restated as stiffness and damping, so a retarget keeps the velocity
 * already in flight.
 */
const physical = (visualDuration: number, bounce: number): Transition => {
  const root = (2 * Math.PI) / (visualDuration * 1.2)
  return { type: 'spring', stiffness: root * root, damping: 2 * (1 - bounce) * root, mass: 1 }
}
const GROW = physical(motionTokens.spring.morph.visualDuration, 0),
  SHRINK = physical(motionTokens.spring.smooth.visualDuration, 0),
  GLIDE = physical(motionTokens.spring.snappy.visualDuration, 0),
  SLIDE = physical(motionTokens.spring.smooth.visualDuration, 0)
const HOVER_INTENT = 70,
  LEAVE_GRACE = 180,
  TRAVEL = 36

/**
 * Panel content slides in from the side of the newly opened item; opening from closed drops in from
 * the bar.
 */
const faceVariants: Variants = {
  hidden: (direction: number) => ({
    opacity: 0,
    x: direction * TRAVEL,
    y: direction ? 0 : -6,
    filter: `blur(${motionTokens.blur.subtle}px)`,
  }),
  shown: {
    opacity: 1,
    x: 0,
    y: 0,
    filter: 'blur(0px)',
    transition: {
      x: SLIDE,
      y: SLIDE,
      opacity: { duration: motionTokens.duration.fast, ease: enter, delay: 0.02 },
      filter: { duration: motionTokens.duration.standard, ease: enter },
    },
  },
  gone: (direction: number) => ({
    opacity: 0,
    x: direction * -TRAVEL * 0.6,
    filter: `blur(${motionTokens.blur.subtle}px)`,
    transition: {
      x: SLIDE,
      opacity: { duration: motionTokens.duration.instant, ease: standard },
      filter: { duration: motionTokens.duration.instant, ease: standard },
    },
  }),
}
const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: motionTokens.duration.fast } },
  gone: { opacity: 0, transition: { duration: motionTokens.duration.instant } },
}

/**
 * A panel face reports its natural height while current; a leaving face floats out of flow and
 * turns inert.
 */
function Face({
  direction,
  reduced,
  onHeight,
  children,
}: {
  direction: number
  reduced: boolean
  onHeight: (height: number) => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const present = useIsPresent()
  useLayoutEffect(() => {
    const node = ref.current
    if (!node || !present) return
    onHeight(node.offsetHeight)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => onHeight(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [present, onHeight])
  return (
    <motion.div
      ref={ref}
      className={cn(
        'relative p-3',
        !present && 'pointer-events-none absolute top-0 right-0 left-0',
      )}
      data-face=""
      data-leaving={present ? undefined : ''}
      custom={direction}
      variants={reduced ? fadeVariants : faceVariants}
      initial="hidden"
      animate="shown"
      exit="gone"
    >
      {children}
    </motion.div>
  )
}

type NavigationLinkProps = Omit<HTMLAttributes<HTMLElement>, 'onClick' | 'children'> & {
  link: { href?: string; label: string }
  onChoose: (event: ReactMouseEvent) => void
  children: ReactNode
}
/**
 * Renders an anchor when the destination has an href and a button otherwise, so demos and real
 * sites share one path.
 */
export function NavigationLink({ link, onChoose, children, ...rest }: NavigationLinkProps) {
  return link.href ? (
    <ProvidedLink {...rest} href={link.href} onClick={onChoose}>
      {children}
    </ProvidedLink>
  ) : (
    <button {...rest} type="button" onClick={onChoose}>
      {children}
    </button>
  )
}

/**
 * A row of top level destinations whose items can open panels of links: the current item is marked
 * by an indicator that glides between items, a pill follows the pointer, and a panel springs open
 * and slides its content in from the side of the item you moved toward. Hover opens with a short
 * intent delay; ← → move between items, ↓ enters a panel, Escape closes it.
 */
export function NavigationMenu({
  items,
  current: currentProp,
  defaultCurrent,
  onCurrentChange,
  onNavigate,
  panels = true,
  appearance = 'line',
  onOpenChange,
  label = 'Main',
  className,
  panelClassName = 'inset-x-0',
}: NavigationMenuProps) {
  const id = useId()
  const reduced = !!useReducedMotion()
  const [innerCurrent, setInnerCurrent] = useState(defaultCurrent)
  const current = currentProp ?? innerCurrent
  const [hovered, setHovered] = useState<string | null>(null)
  const [open, setOpen] = useState<{ value: string; direction: number } | null>(null)
  const [panel, setPanel] = useState<{ height: number | null; grow: boolean }>({
    height: null,
    grow: true,
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRefs = useRef(new Map<string, HTMLButtonElement | HTMLAnchorElement>())
  const panelRef = useRef<HTMLElement>(null)
  const openTimer = useRef<number | undefined>(undefined),
    closeTimer = useRef<number | undefined>(undefined)
  const focusFirst = useRef(false)
  const pointerFocus = usePointerFocus()
  const hasPanels = panels
  const centered = appearance === 'capsule'
  const openItem = open ? items.find((item) => item.value === open.value) : undefined

  const panelOpen = open !== null
  const openChange = useRef(onOpenChange)
  useEffect(() => {
    openChange.current = onOpenChange
  }, [onOpenChange])
  useEffect(() => {
    openChange.current?.(panelOpen)
  }, [panelOpen])

  const clearTimers = useCallback(() => {
    window.clearTimeout(openTimer.current)
    window.clearTimeout(closeTimer.current)
  }, [])
  useEffect(() => clearTimers, [clearTimers])

  const openPanel = useCallback(
    (value: string | null) => {
      setOpen((previous) => {
        if (!value) return null
        if (previous?.value === value) return previous
        const from = previous ? items.findIndex((item) => item.value === previous.value) : -1
        const to = items.findIndex((item) => item.value === value)
        return { value, direction: from < 0 ? 0 : Math.sign(to - from) }
      })
      if (!value) setPanel({ height: null, grow: true })
    },
    [items],
  )

  const close = useCallback(
    (restoreFocus = false) => {
      clearTimers()
      const was = open?.value
      openPanel(null)
      if (restoreFocus && was) pointerFocus.focus(triggerRefs.current.get(was))
    },
    [open, openPanel, clearTimers, pointerFocus],
  )

  const choose = useCallback(
    (destination: NavigationDestination, section: string | undefined) => {
      if (section) {
        if (currentProp === undefined) setInnerCurrent(section)
        onCurrentChange?.(section)
      }
      onNavigate?.(destination)
      close()
    },
    [close, currentProp, onCurrentChange, onNavigate],
  )

  // Outside presses and Escape close an open panel.
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])

  // A menu hidden by its container (a narrow header) closes its panel.
  useEffect(() => {
    const node = rootRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry?.contentRect.width === 0) setOpen(null)
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open || !focusFirst.current) return
    focusFirst.current = false
    const frame = requestAnimationFrame(() =>
      pointerFocus.focus(panelRef.current?.querySelector<HTMLElement>('[data-panel-link]')),
    )
    return () => cancelAnimationFrame(frame)
  }, [open, pointerFocus])

  function onTriggerPointerEnter(event: ReactPointerEvent, value: string) {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(closeTimer.current)
    window.clearTimeout(openTimer.current)
    if (open) openPanel(value)
    else openTimer.current = window.setTimeout(() => openPanel(value), HOVER_INTENT)
  }
  function onRegionPointerLeave(event: ReactPointerEvent) {
    if (event.pointerType !== 'mouse') return
    window.clearTimeout(openTimer.current)
    closeTimer.current = window.setTimeout(() => openPanel(null), LEAVE_GRACE)
  }
  function onRegionPointerEnter(event: ReactPointerEvent) {
    if (event.pointerType === 'mouse') window.clearTimeout(closeTimer.current)
  }

  function onNavKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    const triggers = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>('[data-nav-item]'),
    )
    const index = triggers.indexOf(document.activeElement as HTMLElement)
    if (index === -1) return
    event.preventDefault()
    const nextIndex =
      (index + (event.key === 'ArrowRight' ? 1 : -1) + triggers.length) % triggers.length
    triggers[nextIndex]!.focus()
    if (open) {
      const item = items[nextIndex]
      openPanel(item && hasPanels && item.links?.length ? item.value : null)
    }
  }
  function onTriggerKeyDown(event: ReactKeyboardEvent, value: string) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      focusFirst.current = true
      openPanel(value)
      if (open?.value === value)
        panelRef.current?.querySelector<HTMLElement>('[data-panel-link]')?.focus()
    }
  }
  function onPanelKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (
      event.key !== 'ArrowDown' &&
      event.key !== 'ArrowUp' &&
      event.key !== 'Home' &&
      event.key !== 'End'
    )
      return
    const unique = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        '[data-face]:not([data-leaving]) [data-panel-link]',
      ),
    )
    if (!unique.length) return
    event.preventDefault()
    const index = unique.indexOf(document.activeElement as HTMLElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? unique.length - 1
          : event.key === 'ArrowDown'
            ? Math.min(index + 1, unique.length - 1)
            : index - 1
    if (next < 0) {
      close(true)
      return
    }
    unique[next]?.focus()
  }

  // Growing carries a little life; shrinking settles without overshoot.
  const onHeight = useCallback(
    (height: number) =>
      setPanel((previous) =>
        previous.height === height
          ? previous
          : { height, grow: previous.height === null || height > previous.height },
      ),
    [],
  )

  return (
    <div
      ref={rootRef}
      className={cn('min-w-0', className)}
      onPointerLeave={onRegionPointerLeave}
      onPointerEnter={onRegionPointerEnter}
    >
      <LayoutGroup id={id}>
        {/* Arrow keys and the hover pill are handled here for every item at once; the events come from the focusable items inside. */}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- delegated from the item buttons and links */}
        <nav
          className="min-w-0"
          aria-label={label}
          onKeyDown={onNavKeyDown}
          onPointerLeave={() => setHovered(null)}
        >
          <ul
            className={cn(
              'flex items-center gap-0.5',
              centered && 'rounded-button border border-line bg-hover p-[3px]',
            )}
          >
            {items.map((item) => {
              const isCurrent = current === item.value
              const withPanel = hasPanels && !!item.links?.length
              const isOpen = open?.value === item.value
              const panelId = `${id}-panel`
              const common = {
                className: cn(
                  'relative isolate inline-flex h-9 cursor-pointer items-center gap-1 rounded-button px-3 text-sm/[inherit] font-medium whitespace-nowrap text-ink-2 no-underline transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] hover:text-ink motion-reduce:transition-none',
                  centered && 'h-8 px-3.5',
                  (isCurrent || isOpen) && 'text-ink',
                ),
                'data-nav-item': '',
                'data-current': isCurrent ? '' : undefined,
                'data-open': isOpen ? '' : undefined,
                onPointerEnter: (event: ReactPointerEvent) => {
                  if (event.pointerType === 'mouse') setHovered(item.value)
                  if (withPanel) onTriggerPointerEnter(event, item.value)
                  else if (event.pointerType === 'mouse' && open)
                    closeTimer.current = window.setTimeout(() => openPanel(null), LEAVE_GRACE)
                },
                onFocus: () => setHovered(null),
              }
              const decorations = (
                <>
                  {hovered === item.value && !centered && (
                    <motion.span
                      key="hover"
                      layoutId="hover"
                      className="absolute inset-0 -z-1 rounded-[inherit] bg-hover"
                      transition={reduced ? { duration: 0 } : GLIDE}
                      aria-hidden="true"
                    />
                  )}
                  {isCurrent && (
                    <motion.span
                      key="current"
                      layoutId="current"
                      className={cn(
                        'absolute right-3 bottom-1 left-3 h-0.5 rounded-mark bg-accent',
                        withPanel && 'right-[calc(0.75rem+18px)]',
                        centered &&
                          'inset-0 -z-1 h-auto rounded-[inherit] border border-line bg-surface shadow-resting',
                      )}
                      transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
                      aria-hidden="true"
                    />
                  )}
                </>
              )
              return (
                <li key={item.value} className="flex">
                  {withPanel ? (
                    <button
                      {...common}
                      ref={(node: HTMLButtonElement | null) => {
                        if (node) triggerRefs.current.set(item.value, node)
                        else triggerRefs.current.delete(item.value)
                      }}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={isOpen ? panelId : undefined}
                      onClick={() => {
                        clearTimers()
                        openPanel(isOpen ? null : item.value)
                      }}
                      onKeyDown={(event) => onTriggerKeyDown(event, item.value)}
                    >
                      {decorations}
                      <span className="relative">{item.label}</span>
                      <ChevronDown
                        className={cn(
                          'text-ink-3 transition-transform duration-standard ease-standard motion-reduce:transition-none',
                          isOpen && 'rotate-180',
                        )}
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    <NavigationLink
                      link={item}
                      {...common}
                      aria-current={isCurrent ? 'page' : undefined}
                      onChoose={() =>
                        choose(
                          { label: item.label, href: item.href, section: item.value },
                          item.value,
                        )
                      }
                    >
                      {decorations}
                      <span className="relative">{item.label}</span>
                    </NavigationLink>
                  )}
                </li>
              )
            })}
          </ul>
        </nav>
      </LayoutGroup>
      {hasPanels && (
        <AnimatePresence>
          {openItem?.links && (
            <motion.section
              key="panel"
              id={`${id}-panel`}
              ref={panelRef}
              className={cn(
                'absolute top-[calc(100%-4px)] origin-top overflow-hidden rounded-panel border border-line bg-surface shadow-floating',
                panelClassName,
              )}
              aria-label={openItem.label}
              onKeyDown={onPanelKeyDown}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1, height: panel.height ?? 'auto' }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: motionTokens.duration.instant } }
                  : {
                      opacity: 0,
                      y: -4,
                      scale: 0.99,
                      transition: { duration: motionTokens.duration.exit, ease: standard },
                    }
              }
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      height: panel.grow ? GROW : SHRINK,
                      y: GROW,
                      scale: GROW,
                      opacity: { duration: motionTokens.duration.fast, ease: enter },
                    }
              }
            >
              <AnimatePresence initial={false} custom={open?.direction ?? 0}>
                <Face
                  key={openItem.value}
                  direction={open?.direction ?? 0}
                  reduced={reduced}
                  onHeight={onHeight}
                >
                  <div
                    className={cn(
                      'grid gap-2',
                      openItem.feature && 'grid-cols-[minmax(0,1fr)_minmax(200px,260px)]',
                    )}
                    data-featured={openItem.feature ? '' : undefined}
                  >
                    <ul className="grid grid-cols-2 gap-0.5">
                      {openItem.links.map((link) => (
                        <li key={link.label}>
                          <NavigationLink
                            link={link}
                            className="flex size-full cursor-pointer items-start gap-3 rounded-card bg-transparent p-3 text-left text-ink no-underline transition-[background-color] duration-fast ease-standard hover:bg-hover focus-visible:bg-hover motion-reduce:transition-none"
                            data-panel-link=""
                            onChoose={() =>
                              choose(
                                { label: link.label, href: link.href, section: openItem.value },
                                openItem.value,
                              )
                            }
                          >
                            {link.icon && (
                              <span className="mt-0.5 flex flex-none text-ink-2">{link.icon}</span>
                            )}
                            <span className="grid min-w-0 gap-0.5">
                              <span className="text-sm/[inherit] font-medium">{link.label}</span>
                              {link.description && (
                                <span className="text-sm/[inherit] text-ink-3">
                                  {link.description}
                                </span>
                              )}
                            </span>
                          </NavigationLink>
                        </li>
                      ))}
                    </ul>
                    {openItem.feature && (
                      <NavigationLink
                        link={{ label: openItem.feature.title, href: openItem.feature.href }}
                        className="group/feature grid cursor-pointer content-start gap-1.5 rounded-window bg-hover px-2 pt-2 pb-3 text-left text-ink no-underline"
                        data-panel-link=""
                        onChoose={() =>
                          choose(
                            {
                              label: openItem.feature!.title,
                              href: openItem.feature!.href,
                              section: openItem.value,
                            },
                            openItem.value,
                          )
                        }
                      >
                        {openItem.feature.image && (
                          <span className="relative mb-1 block aspect-16/10 overflow-hidden rounded-[calc(var(--radius-window)-8px)] bg-line">
                            <ProvidedImage
                              className="object-cover transition-transform duration-considered ease-standard group-hover/feature:scale-103 motion-reduce:transition-none"
                              src={openItem.feature.image.src}
                              alt={openItem.feature.image.alt}
                              fill
                              sizes="260px"
                            />
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1.5 px-1 text-sm/[inherit] font-medium">
                          {openItem.feature.title}
                          <ArrowRight
                            className="text-ink-3 transition-transform duration-fast ease-standard group-hover/feature:translate-x-0.5 motion-reduce:transition-none"
                            size={14}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        </span>
                        {openItem.feature.description && (
                          <span className="px-1 text-sm/[inherit] text-ink-3">
                            {openItem.feature.description}
                          </span>
                        )}
                      </NavigationLink>
                    )}
                  </div>
                </Face>
              </AnimatePresence>
            </motion.section>
          )}
        </AnimatePresence>
      )}
    </div>
  )
}

export default NavigationMenu
