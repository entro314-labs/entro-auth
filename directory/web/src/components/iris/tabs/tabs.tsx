'use client'

import { Tabs as TabsPrimitive } from '@base-ui/react/tabs'
import { ChevronLeft as NavArrowLeft, ChevronRight as NavArrowRight } from 'lucide-react'
import { AnimatePresence, LayoutGroup, animate, motion, useReducedMotion } from 'motion/react'
import type { AnimationPlaybackControls, Variants } from 'motion/react'
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import type { RefObject } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { stripKeyDown, useTabGroupLabel } from '../lib/tab-strip'
import { cn, focusFromPointer } from '../lib/utils'

export type TabsVariant = 'pill' | 'underline'
type RootProps = TabsPrimitive.Root.Props & {
  /**
   * `pill` sets the tabs in a tray with a lifted selection; `underline` marks the selected tab with
   * an accent rule.
   */
  variant?: TabsVariant
}
/**
 * `direction` is +1 when the new tab sits after the old one; `panelHeightRef` holds the visible
 * panel height so the next panel can morph from it; `leavingRectRef` pins the outgoing panel where
 * it was on screen.
 */
const TabsContext = createContext<{
  active: string
  layoutId: string
  variant: TabsVariant
  vertical: boolean
  direction: number
  panelHeightRef: RefObject<number | null>
  leavingRectRef: RefObject<DOMRect | null>
}>({
  active: '',
  layoutId: 'tabs',
  variant: 'pill',
  vertical: false,
  direction: 1,
  panelHeightRef: { current: null },
  leavingRectRef: { current: null },
})

export function Tabs({
  value,
  defaultValue,
  onValueChange,
  variant = 'pill',
  className,
  ...props
}: RootProps) {
  const vertical = props.orientation === 'vertical'
  const [internal, setInternal] = useState(defaultValue ?? '')
  const [direction, setDirection] = useState(1)
  // Base UI types tab values as any; this strip keys everything by string.
  const active = String(value ?? internal)
  const layoutId = useId()
  const root = useRef<HTMLDivElement>(null)
  const panelHeightRef = useRef<number | null>(null)
  const leavingRectRef = useRef<DOMRect | null>(null)
  function handleChange(next: string, details: TabsPrimitive.Root.ChangeEventDetails) {
    const frame = root.current
    leavingRectRef.current =
      frame
        ?.querySelector(':scope > [role="tabpanel"]:not([data-hidden])')
        ?.getBoundingClientRect() ?? null
    // Tabs inside one of this set's own panels belong to a nested set, so they stay out of the order.
    const order = frame
      ? Array.from(frame.querySelectorAll<HTMLElement>('[role="tab"][data-value]'))
          .filter((tab) => {
            const panel = tab.closest('[role="tabpanel"]')
            return !panel || !frame.contains(panel)
          })
          .map((tab) => tab.dataset.value)
      : []
    const from = order.indexOf(active),
      to = order.indexOf(next)
    if (from !== -1 && to !== -1 && from !== to) setDirection(to > from ? 1 : -1)
    if (value === undefined) setInternal(next)
    onValueChange?.(next, details)
  }
  // Positioned so an outgoing panel pops out exactly where it was while the next one takes its place.
  return (
    <TabsContext.Provider
      value={{ active, layoutId, variant, vertical, direction, panelHeightRef, leavingRectRef }}
    >
      <LayoutGroup id={layoutId}>
        <TabsPrimitive.Root
          {...props}
          ref={root}
          // Vertical tabs sit beside their panel.
          className={cn('relative', vertical && 'flex items-start gap-6', className)}
          value={active}
          onValueChange={handleChange}
        />
      </LayoutGroup>
    </TabsContext.Provider>
  )
}

/** The strip's variant and orientation, for components that sit inside a TabsList (see TabGroups). */
export function useTabsStrip() {
  const { variant, vertical } = useContext(TabsContext)
  return { variant, vertical }
}

const scrollButton =
  'absolute inset-y-0 z-2 grid w-[33px] place-items-center border-0 bg-hover text-ink focus-visible:[--focus-outline-offset:-3px] disabled:pointer-events-none disabled:opacity-0'

export function TabsList({ className, onKeyDownCapture, ...props }: TabsPrimitive.List.Props) {
  const { active, variant, vertical } = useContext(TabsContext)
  const reduced = useReducedMotion()
  const shell = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ overflow: false, left: false, right: false })
  const update = useCallback(() => {
    const frame = shell.current
    const scroll = viewport.current
    if (!frame || !scroll) return
    const max = Math.max(0, scroll.scrollWidth - scroll.clientWidth)
    const next = {
      overflow: scroll.scrollWidth > frame.clientWidth + 1,
      left: scroll.scrollLeft > 1,
      right: scroll.scrollLeft < max - 1,
    }
    setEdges((previous) =>
      previous.overflow === next.overflow &&
      previous.left === next.left &&
      previous.right === next.right
        ? previous
        : next,
    )
  }, [])
  const reveal = useCallback(
    (tab: HTMLElement | null) => {
      const scroll = viewport.current
      if (!scroll || !tab) return
      const frame = scroll.getBoundingClientRect()
      const item = tab.getBoundingClientRect()
      const max = Math.max(0, scroll.scrollWidth - scroll.clientWidth)
      const left = frame.left + (scroll.scrollLeft > 1 ? 34 : 0)
      const right = frame.right - (scroll.scrollLeft < max - 1 ? 34 : 0)
      const delta =
        item.left < left ? item.left - left : item.right > right ? item.right - right : 0
      if (delta) scroll.scrollBy({ left: delta, behavior: reduced ? 'instant' : 'smooth' })
    },
    [reduced],
  )
  useLayoutEffect(() => {
    const frame = shell.current
    const scroll = viewport.current
    const content = list.current
    if (!frame || !scroll || !content) return
    const observer = new ResizeObserver(update)
    observer.observe(frame)
    observer.observe(scroll)
    observer.observe(content)
    scroll.addEventListener('scroll', update, { passive: true })
    update()
    return () => {
      observer.disconnect()
      scroll.removeEventListener('scroll', update)
    }
  }, [update])
  useLayoutEffect(() => {
    reveal(list.current?.querySelector<HTMLElement>('[role="tab"][data-active]') ?? null)
  }, [active, reveal])
  // The viewport fades out under the edge it can still scroll toward.
  const mask =
    edges.left && edges.right
      ? 'mask-[linear-gradient(to_right,transparent,black_35px,black_calc(100%-35px),transparent)]'
      : edges.left
        ? 'mask-[linear-gradient(to_right,transparent,black_35px,black)]'
        : edges.right
          ? 'mask-[linear-gradient(to_right,black,black_calc(100%-35px),transparent)]'
          : undefined
  // A vertical list stacks its tabs and never scrolls sideways, so it skips the overflow controls.
  if (vertical)
    return (
      <TabsPrimitive.List
        activateOnFocus
        {...props}
        onKeyDownCapture={(event) => {
          onKeyDownCapture?.(event)
          stripKeyDown(event, true)
        }}
        className={cn(
          'isolate flex w-48 flex-none flex-col items-stretch',
          variant === 'pill'
            ? // Pill tabs in a tray whose corners run concentric with theirs: half a tab, plus the
              // padding and the border.
              'gap-1 rounded-[calc(var(--spacing-control-sm)/2+5px)] border border-line bg-hover p-1'
            : 'gap-0.5 border-l border-line',
          className,
        )}
      />
    )
  const scrollTabs = (direction: number) =>
    viewport.current?.scrollBy({
      left: direction * (viewport.current?.clientWidth ?? 0) * 0.75,
      behavior: reduced ? 'instant' : 'smooth',
    })
  return (
    <div
      ref={shell}
      className={cn(
        'relative isolate inline-flex max-w-full min-w-0 items-center',
        // Underline tabs run on a hairline; pill tabs sit in the tray.
        variant === 'pill' ? 'rounded-button border border-line bg-hover' : 'border-b border-line',
      )}
      data-overflow={edges.overflow}
      data-left={edges.left}
      data-right={edges.right}
    >
      {edges.overflow && (
        <button
          type="button"
          className={cn(
            scrollButton,
            'left-0 rounded-l-button',
            variant === 'underline' && 'bg-page',
          )}
          aria-label="Scroll tabs left"
          disabled={!edges.left}
          onClick={() => scrollTabs(-1)}
        >
          <NavArrowLeft width={17} height={17} aria-hidden="true" />
        </button>
      )}
      <motion.div
        ref={viewport}
        layoutScroll
        className={cn(
          'min-w-0 scrollbar-none overflow-x-auto rounded-[inherit] [&::-webkit-scrollbar]:hidden',
          mask,
        )}
        onFocusCapture={(event) => {
          // A tab or a group chip that takes focus is brought out from under the edge.
          if (
            event.target instanceof HTMLElement &&
            (event.target.getAttribute('role') === 'tab' || event.target.matches('[data-tab-chip]'))
          )
            reveal(event.target)
        }}
      >
        {/* The list owns the stacking context so the gliding highlight passes under every label, not over earlier ones. */}
        <TabsPrimitive.List
          activateOnFocus
          {...props}
          ref={list}
          onKeyDownCapture={(event) => {
            onKeyDownCapture?.(event)
            stripKeyDown(event, false)
          }}
          className={cn(
            'isolate inline-flex w-max items-center',
            variant === 'pill' ? 'gap-1 p-1' : 'gap-4',
            className,
          )}
        />
      </motion.div>
      {edges.overflow && (
        <button
          type="button"
          className={cn(
            scrollButton,
            'right-0 rounded-r-button',
            variant === 'underline' && 'bg-page',
          )}
          aria-label="Scroll tabs right"
          disabled={!edges.right}
          onClick={() => scrollTabs(1)}
        >
          <NavArrowRight width={17} height={17} aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export function TabsTrigger({
  className,
  children,
  value,
  onPointerDown,
  'aria-describedby': describedBy,
  ...props
}: TabsPrimitive.Tab.Props) {
  const { active, variant, vertical } = useContext(TabsContext)
  const reduced = useReducedMotion()
  const underline = variant === 'underline'
  // The LayoutGroup in Tabs scopes the highlight to this instance, so it glides between triggers but never flies in from another tab set.
  return (
    <TabsPrimitive.Tab
      {...props}
      value={value}
      data-value={value}
      aria-describedby={useTabGroupLabel(describedBy)}
      onPointerDown={(event) => {
        onPointerDown?.(event)
        focusFromPointer(event)
      }}
      className={cn(
        'relative inline-grid min-h-control-sm flex-none cursor-pointer place-items-center border-0 bg-transparent text-(length:--text-sm) font-medium whitespace-nowrap transition-[color] duration-fast ease-standard [-webkit-tap-highlight-color:transparent] hover:text-ink active:text-ink data-active:text-accent-ink data-disabled:cursor-not-allowed data-disabled:opacity-50 motion-reduce:transition-none',
        underline ? 'text-ink-2' : 'text-ink-3',
        vertical
          ? // Vertical tabs read as a list: full width, text at the start.
            cn(
              'w-full justify-items-start px-3',
              underline ? 'min-h-control-md' : 'rounded-button px-4',
            )
          : underline
            ? 'min-h-control-md px-0.5'
            : 'min-w-22 rounded-button px-3',
        className,
      )}
    >
      {active === value && (
        <motion.span
          className={cn(
            'absolute -z-1 will-change-transform',
            underline
              ? // The accent rule sits on the list's hairline: under the tab, or beside it when vertical.
                vertical
                ? 'inset-y-1.5 -left-px w-0.5 rounded-full bg-accent'
                : 'inset-x-0 -bottom-px h-0.5 rounded-full bg-accent'
              : 'inset-0 rounded-[inherit] border border-line bg-surface shadow-resting',
          )}
          layoutId="selection"
          layoutDependency={active}
          transition={reduced ? { duration: 0 } : motionTokens.spring.morph}
          aria-hidden="true"
        />
      )}
      <span className="relative z-1">{children}</span>
    </TabsPrimitive.Tab>
  )
}

const panelMotion: Variants = {
  enter: (direction: number) => ({ opacity: 0, x: direction * 8 }),
  center: {
    opacity: 1,
    x: 0,
    transition: {
      opacity: { duration: motionTokens.duration.standard, ease: [...motionTokens.ease.enter] },
      x: motionTokens.spring.smooth,
    },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction * -6,
    transition: { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.standard] },
  }),
}
/**
 * Reduced motion: a short crossfade in place. Keys match panelMotion so server and client render
 * identical styles.
 */
const panelFade: Variants = {
  enter: { opacity: 0, x: 0 },
  center: { opacity: 1, x: 0, transition: { duration: motionTokens.duration.instant } },
  exit: { opacity: 0, x: 0, transition: { duration: motionTokens.duration.instant } },
}

export function TabsContent({
  className,
  value,
  keepMounted,
  children,
  ...props
}: TabsPrimitive.Panel.Props) {
  const { active, direction, panelHeightRef, leavingRectRef } = useContext(TabsContext)
  const reduced = useReducedMotion()
  const panel = useRef<HTMLDivElement>(null)
  const selected = active === value
  // An outgoing panel is lifted out of flow by the presence animation (data-motion-pop-id); it drops its margin so it stays in place and ignores stray clicks.
  const classes = cn(
    'mt-4 text-sm leading-body text-ink-2 focus-visible:rounded-control focus-visible:[--focus-outline-offset:3px] data-hidden:pointer-events-none data-motion-pop-id:mt-0 data-[orientation=vertical]:mt-0 data-[orientation=vertical]:min-w-0 data-[orientation=vertical]:flex-1',
    className,
  )
  // The incoming panel starts at the outgoing panel's height and settles at its own, so content below glides instead of jumping.
  useLayoutEffect(() => {
    const node = panel.current
    if (!node || keepMounted) return
    // Outgoing: the tab root may have changed size around it, so pin the panel to where it was while it fades.
    if (!selected) {
      const before = leavingRectRef.current
      const now = node.getBoundingClientRect()
      if (before) node.style.translate = `${before.left - now.left}px ${before.top - now.top}px`
      node.inert = true
      return
    }
    node.style.translate = ''
    node.inert = false
    const from = panelHeightRef.current
    const to = node.offsetHeight
    let controls: AnimationPlaybackControls | undefined
    // The height lives on the panel's motion element after the animation; clearing only the inline
    // style lets motion write the last pixel height back on its next render (a file switched inside
    // the panel, say), pinning a panel that has since grown or shrunk. Hand the value back as auto.
    const release = () => {
      animate(node, { height: 'auto' }, { duration: 0 })
      node.style.overflow = ''
    }
    if (from !== null && Math.abs(from - to) > 1 && !reduced) {
      if (to > from) node.style.overflow = 'clip'
      controls = animate(
        node,
        { height: [from, to] },
        { ...motionTokens.spring.smooth, onComplete: release },
      )
    }
    panelHeightRef.current = controls && from !== null ? from : to
    const observer = new ResizeObserver(() => {
      panelHeightRef.current = node.offsetHeight
    })
    observer.observe(node)
    return () => {
      observer.disconnect()
      controls?.stop()
      release()
    }
  }, [selected, reduced, keepMounted, panelHeightRef, leavingRectRef])
  // A kept panel stays in the DOM and visible to the consumer's own styling (Base UI would hide it), as a forced mount did.
  if (keepMounted)
    return (
      <TabsPrimitive.Panel {...props} value={value} keepMounted hidden={false} className={classes}>
        {children}
      </TabsPrimitive.Panel>
    )
  // The outgoing panel is kept by the presence animation, not by Base UI: hidden is overridden so it stays visible while it leaves.
  return (
    <AnimatePresence initial={false} mode="popLayout" custom={direction}>
      {selected && (
        <TabsPrimitive.Panel
          {...props}
          key={value}
          value={value}
          keepMounted
          hidden={false}
          className={classes}
          render={
            <motion.div
              ref={panel}
              custom={direction}
              variants={reduced ? panelFade : panelMotion}
              initial="enter"
              animate="center"
              exit="exit"
            />
          }
        >
          {children}
        </TabsPrimitive.Panel>
      )}
    </AnimatePresence>
  )
}
