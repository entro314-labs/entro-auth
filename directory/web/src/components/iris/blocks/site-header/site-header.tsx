'use client'

import {
  BookOpen,
  Boxes,
  ChevronDown,
  History,
  LayoutTemplate,
  Menu,
  MessagesSquare,
  Palette,
  PanelsTopLeft,
  Route,
  X,
} from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Transition } from 'motion/react'
import { forwardRef, useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'

import { photo } from '../../lib/media'
import { motionTokens } from '../../lib/motion-tokens'
import { ProvidedLink } from '../../lib/provider'
import { usePointerFocus } from '../../lib/use-pointer-focus'
import { cn } from '../../lib/utils'
import { Button } from '../../button/button'
import {
  NavigationLink,
  NavigationMenu,
} from '../../navigation-menu/navigation-menu'
import type {
  NavigationDestination,
  NavigationMenuItem,
} from '../../navigation-menu/navigation-menu'
import SegmentedControl from '../../segmented-control/segmented-control'

export type SiteHeaderVariant = 'simple' | 'centered' | 'mega'

export interface SiteHeaderAction {
  label: string
  href?: string
  onClick?: () => void
}

export interface SiteHeaderProps {
  /**
   * `simple` puts links beside the brand, `centered` centers them in a quiet capsule, `mega` opens
   * panels for items with links.
   */
  variant?: SiteHeaderVariant
  brand?: { name: string; href?: string; mark?: ReactNode }
  items?: NavigationMenuItem[]
  /** Value of the item that holds the current page (controlled). */
  current?: string
  /** Initial current item when uncontrolled. */
  defaultCurrent?: string
  /** Called when a destination inside an item is chosen, with that item's value. */
  onCurrentChange?: (value: string) => void
  /** Called for every destination: items, panel links, the brand, and actions with an href. */
  onNavigate?: (destination: NavigationDestination) => void
  /** A quiet action before the primary one, such as Sign in. Pass null to hide it. */
  secondaryAction?: SiteHeaderAction | null
  /** The one primary action at the end of the bar. Pass null to hide it. */
  primaryAction?: SiteHeaderAction | null
  /** Sticks to the top of its scroll container. Defaults to true. */
  sticky?: boolean
  /** The element that scrolls, when it is not the window. The header turns solid once it scrolls. */
  scrollContainer?: RefObject<HTMLElement | null>
  /** Pixels of scroll before the background turns solid. Defaults to 8. */
  scrollThreshold?: number
  /** Accessible name of the navigation landmark. */
  label?: string
  className?: string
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
const GROW = physical(0.44, 0),
  SHRINK = physical(0.34, 0)
/** Matches the container query in site-header.module.css. */
const COLLAPSE_BELOW = 760

const sheetRow =
  'flex min-h-13 w-full cursor-pointer items-center justify-between gap-3 bg-transparent px-1 text-left text-base/[inherit] font-medium text-ink no-underline [-webkit-tap-highlight-color:transparent]'

const ICON = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const
const brandBookImage = photo('notdocs-spec')

export const siteHeaderExampleItems: NavigationMenuItem[] = [
  {
    value: 'library',
    label: 'Library',
    links: [
      {
        label: 'Components',
        description: 'Inputs, overlays, charts and data display',
        icon: <Boxes {...ICON} />,
      },
      {
        label: 'Blocks',
        description: 'Headers, heroes, pricing and footers',
        icon: <PanelsTopLeft {...ICON} />,
      },
      {
        label: 'AI interface',
        description: 'Composers, sources and agent runs',
        icon: <MessagesSquare {...ICON} />,
      },
      {
        label: 'Tokens',
        description: 'Colour, radius, type and motion',
        icon: <Palette {...ICON} />,
      },
    ],
    feature: {
      title: 'Brand book',
      description: 'Principles, writing rules, colour and motion.',
      image: { src: brandBookImage.src, alt: brandBookImage.alt },
    },
  },
  {
    value: 'guides',
    label: 'Guides',
    links: [
      {
        label: 'Install',
        description: 'Add any item with the shadcn CLI',
        icon: <Route {...ICON} />,
      },
      {
        label: 'Writing rules',
        description: 'Sentence case, short and literal',
        icon: <BookOpen {...ICON} />,
      },
      {
        label: 'Card guidelines',
        description: 'When to use each piece, with its props',
        icon: <LayoutTemplate {...ICON} />,
      },
      {
        label: 'Changelog',
        description: 'Every release and what it changed',
        icon: <History {...ICON} />,
      },
    ],
  },
  { value: 'registry', label: 'Registry' },
  { value: 'brand', label: 'Brand book' },
]

function useScrolled(threshold: number, container?: RefObject<HTMLElement | null>) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const node = container?.current ?? null
    const target: HTMLElement | Window = node ?? window
    const read = () => (node ? node.scrollTop : window.scrollY)
    // Turns solid past the threshold and clear again only near the top, so it never flickers at the edge.
    const update = () => {
      const y = read()
      setScrolled((previous) => (previous ? y > threshold / 2 : y > threshold))
    }
    update()
    target.addEventListener('scroll', update, { passive: true })
    return () => target.removeEventListener('scroll', update)
  }, [threshold, container])
  return scrolled
}

const DEFAULT_PRIMARY_ACTION: NonNullable<SiteHeaderProps['primaryAction']> = {
  label: 'Browse components',
}
const DEFAULT_SECONDARY_ACTION: NonNullable<SiteHeaderProps['secondaryAction']> = {
  label: 'Install',
}
const DEFAULT_BRAND: NonNullable<SiteHeaderProps['brand']> = { name: 'Iris UI' }

/**
 * A website header in three layouts. It sticks to the top and turns solid once the page scrolls,
 * marks the current section with an indicator that glides between links, opens springy mega menu
 * panels whose content slides in from the side you moved toward, and folds into a menu sheet on
 * narrow containers.
 */
export const SiteHeader = forwardRef<HTMLElement, SiteHeaderProps>(function SiteHeader(
  {
    variant = 'mega',
    brand = DEFAULT_BRAND,
    items = siteHeaderExampleItems,
    current: currentProp,
    defaultCurrent,
    onCurrentChange,
    onNavigate,
    secondaryAction = DEFAULT_SECONDARY_ACTION,
    primaryAction = DEFAULT_PRIMARY_ACTION,
    sticky = true,
    scrollContainer,
    scrollThreshold = 8,
    label = 'Main',
    className,
  },
  ref,
) {
  const id = useId()
  const reduced = !!useReducedMotion()
  const scrolled = useScrolled(scrollThreshold, scrollContainer)
  const [innerCurrent, setInnerCurrent] = useState(defaultCurrent)
  const current = currentProp ?? innerCurrent
  // A panel open in the navigation turns the bar solid, as scrolling does.
  const [navOpen, setNavOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const rootRef = useRef<HTMLElement | null>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const pointerFocus = usePointerFocus()
  const centered = variant === 'centered'

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    },
    [ref],
  )

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      setMenuOpen(false)
      setExpanded(null)
      if (restoreFocus) pointerFocus.focus(menuButtonRef.current)
    },
    [pointerFocus],
  )

  const setCurrent = useCallback(
    (section: string) => {
      if (currentProp === undefined) setInnerCurrent(section)
      onCurrentChange?.(section)
    },
    [currentProp, onCurrentChange],
  )
  const choose = useCallback(
    (destination: NavigationDestination, section: string | undefined) => {
      if (section) setCurrent(section)
      onNavigate?.(destination)
      closeMenu()
    },
    [closeMenu, setCurrent, onNavigate],
  )

  // Outside presses and Escape close the menu sheet; the navigation closes its own panels.
  useEffect(() => {
    if (!menuOpen) return
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) closeMenu()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeMenu(true)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen, closeMenu])

  // The sheet belongs to narrow layouts: widening the container closes it, and it holds the page still while open.
  useEffect(() => {
    const node = rootRef.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      if (entry.contentRect.width >= COLLAPSE_BELOW) {
        setMenuOpen(false)
        setExpanded(null)
      }
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!menuOpen) return
    const scroller: HTMLElement = scrollContainer?.current ?? document.documentElement
    const previous = scroller.style.getPropertyValue('overflow')
    scroller.style.setProperty('overflow', 'hidden')
    return () => {
      if (previous) scroller.style.setProperty('overflow', previous)
      else scroller.style.removeProperty('overflow')
    }
  }, [menuOpen, scrollContainer])

  const actionNode = (action: SiteHeaderAction, kind: 'secondary' | 'primary', extra = '') => {
    const onClick = () => {
      action.onClick?.()
      if (action.href) onNavigate?.({ label: action.label, href: action.href })
      closeMenu()
    }
    if (!action.href)
      return (
        <Button
          type="button"
          variant={kind === 'secondary' ? 'ghost' : 'primary'}
          className={extra}
          onClick={onClick}
        >
          {action.label}
        </Button>
      )
    const cls = cn(
      'inline-flex h-9 cursor-pointer items-center justify-center rounded-button border border-transparent px-3.5 text-sm/[inherit] font-medium whitespace-nowrap no-underline transition-[transform,background-color,opacity] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] active:scale-97 motion-reduce:transition-none motion-reduce:active:scale-none',
      kind === 'secondary'
        ? 'bg-transparent text-ink-2 hover:bg-hover hover:text-ink'
        : 'bg-accent text-on-accent hover:bg-accent-ink',
      extra,
    )
    return (
      <ProvidedLink className={cls} href={action.href} onClick={onClick}>
        {action.label}
      </ProvidedLink>
    )
  }

  const brandNode = (
    <NavigationLink
      link={{ label: brand.name, href: brand.href }}
      className="inline-flex cursor-pointer items-center gap-2 rounded-control py-2 pr-2 text-base/[inherit] font-medium text-ink no-underline"
      onChoose={() => {
        onNavigate?.({ label: brand.name, href: brand.href })
        closeMenu()
      }}
    >
      {brand.mark}
      <span>{brand.name}</span>
    </NavigationLink>
  )

  return (
    <header
      ref={setRefs}
      className={cn(
        '@container/site-header relative z-20 border-b border-transparent bg-transparent font-body tracking-body text-ink transition-[background-color,border-color,box-shadow] duration-standard ease-standard motion-reduce:transition-none',
        sticky && 'sticky top-0',
        (scrolled || menuOpen || navOpen) && 'border-line bg-page shadow-resting',
        className,
      )}
      data-variant={variant}
      data-scrolled={scrolled || menuOpen || navOpen ? '' : undefined}
    >
      <div className="relative mx-auto max-w-[1200px] px-6 @max-[760px]/site-header:px-4">
        <div
          className={cn(
            'flex h-16 items-center gap-2',
            centered && 'grid grid-cols-[1fr_auto_1fr] @max-[760px]/site-header:flex',
          )}
        >
          <div className="flex min-w-0">{brandNode}</div>
          <NavigationMenu
            // A new layout starts its indicators afresh instead of gliding from the old one.
            key={variant}
            items={items}
            current={current}
            onCurrentChange={setCurrent}
            onNavigate={(destination) => {
              onNavigate?.(destination)
              closeMenu()
            }}
            panels={variant === 'mega'}
            appearance={centered ? 'capsule' : 'line'}
            onOpenChange={setNavOpen}
            label={label}
            className={cn('ml-4 @max-[760px]/site-header:hidden', centered && 'm-0')}
            panelClassName="right-6 left-6"
          />
          <div className={cn('ml-auto flex items-center gap-2', centered && 'justify-self-end')}>
            {secondaryAction &&
              actionNode(secondaryAction, 'secondary', '@max-[760px]/site-header:hidden')}
            {primaryAction && actionNode(primaryAction, 'primary')}
            <button
              ref={menuButtonRef}
              type="button"
              className="relative hidden size-10 cursor-pointer place-items-center rounded-button bg-transparent text-ink transition-[background-color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] active:bg-hover @max-[760px]/site-header:grid"
              aria-expanded={menuOpen}
              aria-controls={`${id}-sheet`}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => {
                if (menuOpen) closeMenu()
                else setMenuOpen(true)
              }}
            >
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span
                  key={menuOpen ? 'close' : 'open'}
                  className="grid place-items-center"
                  initial={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, rotate: menuOpen ? -45 : 45, scale: 0.8 }
                  }
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, rotate: menuOpen ? 45 : -45, scale: 0.8 }
                  }
                  transition={
                    reduced
                      ? { duration: 0 }
                      : {
                          ...motionTokens.spring.snappy,
                          opacity: { duration: motionTokens.duration.instant },
                        }
                  }
                >
                  {menuOpen ? (
                    <X size={20} strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Menu size={20} strokeWidth={1.75} aria-hidden="true" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              key="scrim"
              className="absolute top-full right-0 left-0 h-dvh bg-scrim-soft @min-[760px]/site-header:hidden"
              onClick={() => closeMenu()}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: reduced ? 0 : motionTokens.duration.standard,
                ease: standard,
              }}
              aria-hidden="true"
            />
            <motion.div
              key="sheet"
              id={`${id}-sheet`}
              className="absolute top-full right-0 left-0 overflow-hidden border-b border-line bg-page @min-[760px]/site-header:hidden"
              initial={reduced ? { opacity: 0 } : { height: 0 }}
              animate={reduced ? { opacity: 1 } : { height: 'auto' }}
              exit={reduced ? { opacity: 0 } : { height: 0, transition: SHRINK }}
              transition={reduced ? { duration: 0 } : GROW}
            >
              <nav
                className="max-h-(--site-header-sheet-max,calc(100dvh-65px)) overflow-y-auto overscroll-contain px-4 pt-2 pb-5"
                aria-label={label}
              >
                <ul>
                  {items.map((item, index) => {
                    const isCurrent = current === item.value
                    const group = !!item.links?.length && variant === 'mega'
                    const isExpanded = expanded === item.value
                    const rowMotion = {
                      initial: reduced ? false : { opacity: 0, y: -6 },
                      animate: { opacity: 1, y: 0 },
                      transition: {
                        duration: motionTokens.duration.standard,
                        ease: enter,
                        delay: reduced ? 0 : 0.04 + index * motionTokens.stagger.item,
                      },
                    } as const
                    return (
                      <motion.li
                        key={item.value}
                        className="border-b border-line-soft"
                        {...rowMotion}
                      >
                        {group ? (
                          <>
                            <button
                              type="button"
                              className={sheetRow}
                              data-current={isCurrent ? '' : undefined}
                              aria-expanded={isExpanded}
                              aria-controls={`${id}-group-${item.value}`}
                              onClick={() => setExpanded(isExpanded ? null : item.value)}
                            >
                              <span>{item.label}</span>
                              <ChevronDown
                                className={cn(
                                  'text-ink-3 transition-transform duration-standard ease-standard motion-reduce:transition-none',
                                  isExpanded && 'rotate-180',
                                )}
                                size={18}
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            </button>
                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  key="group"
                                  id={`${id}-group-${item.value}`}
                                  className="overflow-hidden"
                                  initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                                  animate={
                                    reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }
                                  }
                                  exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                                  transition={
                                    reduced
                                      ? { duration: 0 }
                                      : {
                                          height: motionTokens.spring.smooth,
                                          opacity: { duration: motionTokens.duration.fast },
                                        }
                                  }
                                >
                                  <ul className="grid pb-3">
                                    {item.links!.map((link) => (
                                      <li key={link.label}>
                                        <NavigationLink
                                          link={link}
                                          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-control bg-transparent px-2 text-left text-sm/[inherit] text-ink-2 no-underline active:bg-hover active:text-ink"
                                          onChoose={() =>
                                            choose(
                                              {
                                                label: link.label,
                                                href: link.href,
                                                section: item.value,
                                              },
                                              item.value,
                                            )
                                          }
                                        >
                                          {link.icon}
                                          <span>{link.label}</span>
                                        </NavigationLink>
                                      </li>
                                    ))}
                                  </ul>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </>
                        ) : (
                          <NavigationLink
                            link={item}
                            className={sheetRow}
                            data-current={isCurrent ? '' : undefined}
                            aria-current={isCurrent ? 'page' : undefined}
                            onChoose={() =>
                              choose(
                                { label: item.label, href: item.href, section: item.value },
                                item.value,
                              )
                            }
                          >
                            <span>{item.label}</span>
                            {isCurrent && (
                              <span
                                className="size-1.5 rounded-full bg-accent"
                                aria-hidden="true"
                              />
                            )}
                          </NavigationLink>
                        )}
                      </motion.li>
                    )
                  })}
                </ul>
                {(secondaryAction || primaryAction) && (
                  <motion.div
                    className="mt-5 grid grid-cols-2 gap-2"
                    initial={reduced ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: motionTokens.duration.standard,
                      ease: enter,
                      delay: reduced ? 0 : 0.04 + items.length * motionTokens.stagger.item,
                    }}
                  >
                    {secondaryAction && actionNode(secondaryAction, 'secondary', 'border-line')}
                    {primaryAction && actionNode(primaryAction, 'primary')}
                  </motion.div>
                )}
              </nav>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </header>
  )
})

SiteHeader.displayName = 'SiteHeader'

const variantOptions = [
  { value: 'mega', label: 'Mega menu' },
  { value: 'simple', label: 'Simple' },
  { value: 'centered', label: 'Centered' },
]
const pageLabels: Record<string, string> = {
  library: 'Library',
  guides: 'Guides',
  registry: 'Registry',
  brand: 'Brand book',
}

/** Preview: the header inside a small scrolling page, with a switch between its three layouts. */
export function SiteHeaderBlock({ variant: initial = 'mega' }: { variant?: SiteHeaderVariant }) {
  const [variant, setVariant] = useState<SiteHeaderVariant>(initial)
  const [current, setCurrent] = useState('library')
  const [last, setLast] = useState<string | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  return (
    <div className="grid w-full justify-items-center gap-4">
      <SegmentedControl
        label="Header layout"
        options={variantOptions}
        value={variant}
        onValueChange={(value) => setVariant(value as SiteHeaderVariant)}
      />
      <div
        className="@container relative h-[520px] w-full overflow-y-auto overscroll-contain rounded-window border border-line bg-page [--site-header-sheet-max:calc(520px-67px)]"
        ref={scrollRef}
      >
        <SiteHeader
          variant={variant}
          current={current}
          onCurrentChange={setCurrent}
          onNavigate={(destination) => setLast(destination.label)}
          scrollContainer={scrollRef}
          secondaryAction={{ label: 'Install', onClick: () => setLast('Install') }}
          primaryAction={{
            label: 'Browse components',
            onClick: () => setLast('Browse components'),
          }}
        />
        <div className="mt-[-65px]">
          <div className="grid justify-items-center gap-3 bg-(image:--gradient-soft) px-6 pt-32 pb-18 text-center @max-[520px]:px-4 @max-[520px]:pt-28 @max-[520px]:pb-14">
            <h2 className="font-display text-3xl leading-display font-medium tracking-display">
              {pageLabels[current] ?? 'Iris UI'}
            </h2>
            <p className="sr-only" aria-live="polite">
              {last ? `Opened ${last}` : ''}
            </p>
          </div>
          <div className="grid gap-3 p-6" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="grid grid-cols-3 gap-3 @max-[520px]:grid-cols-1">
                {[0, 1, 2].map((cell) => (
                  <span
                    key={cell}
                    className={cn('h-30 rounded-card bg-hover', cell > 0 && '@max-[520px]:hidden')}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default SiteHeaderBlock
