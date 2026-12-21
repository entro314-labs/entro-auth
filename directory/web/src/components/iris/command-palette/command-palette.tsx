'use client'

import { Command as CommandIcon, Search, X } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import type { Transition, ValueAnimationTransition, Variants } from 'motion/react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

export interface CommandItem {
  id: string
  label: string
  description?: string
  group?: string
  keywords?: string[]
  icon?: ReactNode
  shortcut?: string
}
/** The palette's own words, for an interface that is not in English. */
export interface CommandPaletteLabels {
  /** Names the clear button. */
  clear: string
  /** Names the Esc button shown with `onClose`. */
  close: string
  /** Names the list of results. */
  results: string
  /** Heading of items without a `group`. */
  group: string
  /** Shown when nothing matches. */
  emptyTitle: string
  emptyHint: string
}

const defaultLabels: CommandPaletteLabels = {
  clear: 'Clear search',
  close: 'Close command palette',
  results: 'Command results',
  group: 'Actions',
  emptyTitle: 'No matching actions',
  emptyHint: 'Try a different word or clear the search.',
}

export interface CommandPaletteProps {
  items: CommandItem[]
  placeholder?: string
  onSelect?: (item: CommandItem) => void
  onClose?: () => void
  label?: string
  /** Focus the search field on mount, for a palette that opens on demand. */ autoFocus?: boolean
  /** The typed text, when the caller keeps it (to search somewhere else as it changes). */
  query?: string
  /** Called with the typed text on every change, controlled or not. */
  onQueryChange?: (query: string) => void
  /**
   * `false` shows `items` as they are: the caller has already matched them to the text, for results
   * that come from a server or need another matching rule than "contains".
   */
  filter?: boolean
  /** `false` leaves ⌘K and Ctrl K to the caller, for a palette that the same keys open and close. */
  shortcut?: boolean
  labels?: Partial<CommandPaletteLabels>
}

const enter: Transition = {
  duration: motionTokens.duration.standard,
  ease: [...motionTokens.ease.enter],
}
const leave: Transition = {
  duration: motionTokens.duration.instant,
  ease: [...motionTokens.ease.standard],
}
const GLIDE_ROWS = 6
/**
 * Rows fade out while the rest glide into their place; when the list snaps they leave at once so
 * nothing overlaps the new rows.
 */
/** Keyboard hints: the ⌘ K badge and per-result shortcuts. They hide on narrow screens. */
const key =
  'inline-flex flex-none items-center justify-center border font-[inherit] text-xs leading-none font-medium text-ink-3 tabular-nums max-[480px]:hidden'
/** Small square buttons in the search row that light up under the pointer. */
const rowButton =
  'flex-none cursor-pointer place-items-center rounded-button text-ink-3 transition-[color,background-color] duration-fast ease-standard hover:bg-surface hover:text-ink active:bg-surface active:text-ink motion-reduce:transition-none'
const rowExit: Variants = {
  exit: (glide: boolean) => ({ opacity: 0, transition: glide ? leave : { duration: 0 } }),
}

export function CommandPalette({
  items,
  placeholder = 'Search commands',
  onSelect,
  onClose,
  label = 'Command palette',
  autoFocus = false,
  query: controlledQuery,
  onQueryChange,
  filter = true,
  shortcut = true,
  labels: givenLabels,
}: CommandPaletteProps) {
  const labels = { ...defaultLabels, ...givenLabels }
  const inputId = useId()
  const [ownQuery, setOwnQuery] = useState('')
  const query = controlledQuery ?? ownQuery
  const setQuery = (next: string) => {
    if (controlledQuery === undefined) setOwnQuery(next)
    onQueryChange?.(next)
  }
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const [listHeight, setListHeight] = useState<number | 'auto'>('auto')
  const reduced = useReducedMotion()
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const pointer = useRef(false)
  const lastPointer = useRef({ x: -1, y: -1 })
  const highlightShown = useRef(false)
  const highlightY = useMotionValue(0)
  const highlightHeight = useMotionValue(0)
  const highlightOpacity = useMotionValue(0)
  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!filter || !normalized) return items
    return items.filter((item) =>
      [item.label, item.description, item.group, ...(item.keywords ?? [])]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalized),
    )
  }, [items, query, filter])
  const groupedItems = useMemo(() => {
    const grouped = new Map<string, Array<{ item: CommandItem; index: number }>>()
    filtered.forEach((item, index) => {
      const group = item.group ?? labels.group
      const entries = grouped.get(group) ?? []
      entries.push({ item, index })
      grouped.set(group, entries)
    })
    return [...grouped.entries()]
  }, [filtered, labels.group])
  // When every remaining row moves within about a viewport, the list closes its gaps with a glide. A long jump (the first letters typed into a long list) snaps like a search result list instead of streaking rows through the frame; only the frame height morphs.
  const [shift, setShift] = useState({ list: filtered, glide: true })
  if (shift.list !== filtered) {
    const before = new Map(shift.list.map((item, index) => [item.id, index]))
    setShift({
      list: filtered,
      glide: filtered.every(
        (item, index) => Math.abs((before.get(item.id) ?? index) - index) <= GLIDE_ROWS,
      ),
    })
  }
  const glide = shift.glide && !reduced
  const safeActiveIndex =
    activeIndex === null ? -1 : Math.min(activeIndex, Math.max(filtered.length - 1, 0))
  const activeId = filtered[safeActiveIndex]?.id

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus({ preventScroll: true })
  }, [autoFocus])

  useEffect(() => {
    if (!shortcut) return
    const focusShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
    }
    document.addEventListener('keydown', focusShortcut)
    return () => document.removeEventListener('keydown', focusShortcut)
  }, [shortcut])

  // The results frame follows the list height, so filtering closes or opens the gap instead of snapping.
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const observer = new ResizeObserver(([entry]) =>
      setListHeight(Math.round(entry?.borderBoxSize?.[0]?.blockSize ?? list.offsetHeight)),
    )
    observer.observe(list)
    return () => observer.disconnect()
  }, [])

  // One highlight follows the active result: a spring for the pointer, a quick slide for arrow keys, a fade when it first appears.
  useLayoutEffect(() => {
    const node = activeId ? document.getElementById(`${inputId}-${activeId}`) : null
    if (!node) {
      highlightShown.current = false
      animate(highlightOpacity, 0, { duration: reduced ? 0 : motionTokens.duration.instant })
      return
    }
    const move: ValueAnimationTransition<number> =
      !highlightShown.current || reduced
        ? { duration: 0 }
        : pointer.current
          ? motionTokens.spring.snappy
          : { duration: motionTokens.duration.instant, ease: [...motionTokens.ease.enter] }
    // Rows sit inside positioned groups, so their offset is summed up to the list (layout transforms stay out of it).
    let top = 0
    for (
      let element: HTMLElement | null = node;
      element && element !== listRef.current;
      element = element.offsetParent as HTMLElement | null
    )
      top += element.offsetTop + (element === node ? 0 : element.clientTop)
    animate(highlightY, top, move)
    animate(highlightHeight, node.offsetHeight, move)
    animate(highlightOpacity, 1, { duration: reduced ? 0 : motionTokens.duration.instant })
    highlightShown.current = true
  }, [activeId, inputId, reduced, highlightY, highlightHeight, highlightOpacity])

  useEffect(() => {
    if (!activeId) return
    document.getElementById(`${inputId}-${activeId}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeId, inputId])

  function choose(item: CommandItem) {
    onSelect?.(item)
    setQuery('')
    setActiveIndex(null)
    inputRef.current?.focus()
  }
  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    pointer.current = false
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => Math.min((index ?? -1) + 1, Math.max(filtered.length - 1, 0)))
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => Math.max((index ?? filtered.length) - 1, 0))
    }
    if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    }
    if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(Math.max(filtered.length - 1, 0))
    }
    // Enter runs the highlighted result; after typing, with nothing highlighted yet, it runs the top match.
    const target = filtered[safeActiveIndex] ?? (query ? filtered[0] : undefined)
    if (event.key === 'Enter' && target) {
      event.preventDefault()
      choose(target)
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (query) {
        setQuery('')
        setActiveIndex(null)
      } else onClose?.()
    }
  }

  return (
    <motion.div
      className="w-full origin-top overflow-hidden rounded-panel border border-line bg-surface shadow-floating"
      initial={reduced ? false : { opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        reduced
          ? { duration: 0 }
          : {
              default: motionTokens.spring.smooth,
              opacity: { duration: motionTokens.duration.fast, ease: [...motionTokens.ease.enter] },
            }
      }
    >
      <div className="relative flex min-h-[54px] items-center gap-2.5 border-b border-line-soft px-3.5 py-2 transition-[background] duration-fast ease-standard focus-within:bg-hover motion-reduce:transition-none max-[480px]:gap-2 max-[480px]:px-[11px]">
        <span className="grid size-[22px] flex-none place-items-center text-ink-3">
          <Search width={18} height={18} strokeWidth={1.75} aria-hidden="true" />
        </span>
        <label className="sr-only" htmlFor={inputId}>
          {label}
        </label>
        <input
          ref={inputRef}
          id={inputId}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={`${inputId}-results`}
          aria-activedescendant={activeId ? `${inputId}-${activeId}` : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setActiveIndex(null)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className="min-w-0 flex-1 border-0 bg-transparent text-(length:--text-sm) text-ink outline-0 placeholder:text-ink-3 focus-visible:outline-none"
        />
        <AnimatePresence mode="popLayout" initial={false}>
          {query ? (
            <motion.button
              key="clear"
              className={cn(rowButton, 'grid size-6 border-0 bg-transparent')}
              type="button"
              aria-label={labels.clear}
              onClick={() => {
                setQuery('')
                setActiveIndex(null)
                inputRef.current?.focus()
              }}
              initial={
                reduced
                  ? false
                  : { opacity: 0, scale: 0.6, filter: `blur(${motionTokens.blur.subtle}px)` }
              }
              animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      scale: 0.6,
                      filter: `blur(${motionTokens.blur.subtle}px)`,
                      transition: leave,
                    }
              }
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                      default: motionTokens.spring.snappy,
                      opacity: { duration: motionTokens.duration.instant },
                    }
              }
            >
              <X width={15} height={15} aria-hidden="true" />
            </motion.button>
          ) : null}
        </AnimatePresence>
        {onClose ? (
          <button
            className={cn(
              rowButton,
              // Drawn as a key cap beside the ⌘ K hint, so it keeps the key shape rather than the pill.
              'grid h-6 min-w-[27px] rounded-chip border border-line-soft bg-transparent px-1.5 text-xs leading-none font-medium',
            )}
            type="button"
            aria-label={labels.close}
            onClick={onClose}
          >
            Esc
          </button>
        ) : null}
        <kbd
          className={cn(key, 'h-6 min-w-[38px] gap-0.5 rounded-chip border-line bg-hover px-1.5')}
        >
          ⌘ K
        </kbd>
      </div>
      {/* The frame animates to the list height; the list keeps its own scroll. */}
      <motion.div
        className="overflow-hidden"
        initial={false}
        animate={{ height: listHeight }}
        transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}
      >
        <motion.div
          ref={listRef}
          layoutScroll
          id={`${inputId}-results`}
          className="relative max-h-[342px] overflow-auto px-2 py-1.5 max-[480px]:p-1.5"
          role="listbox"
          aria-label={labels.results}
        >
          <motion.span
            className="pointer-events-none absolute top-0 right-2 left-2 rounded-control bg-hover opacity-0 max-[480px]:right-1.5 max-[480px]:left-1.5"
            style={{ y: highlightY, height: highlightHeight, opacity: highlightOpacity }}
            aria-hidden="true"
          />
          {/* Results leave before the empty state arrives, so the frame makes one height change instead of two. */}
          <AnimatePresence mode="wait" initial={false}>
            {filtered.length ? (
              <motion.div
                key="results"
                initial={reduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, transition: leave }
                }
                transition={enter}
              >
                {/* Filtered-out rows pop out of the flow as they fade, so the rest glide up and the frame starts closing on the same keystroke. */}
                <AnimatePresence mode="popLayout" initial={false} custom={glide}>
                  {groupedItems.map(([group, entries]) => (
                    <motion.div
                      layout={glide ? 'position' : false}
                      className="relative [&+&]:mt-1.5"
                      role="group"
                      aria-label={group}
                      key={group}
                      variants={rowExit}
                      initial={reduced ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit="exit"
                      transition={
                        reduced
                          ? { duration: 0 }
                          : { default: enter, layout: motionTokens.spring.smooth }
                      }
                    >
                      <span
                        className="block px-2 pt-1.5 pb-[3px] text-xs leading-body font-medium text-ink-3"
                        aria-hidden="true"
                      >
                        {group}
                      </span>
                      <AnimatePresence mode="popLayout" initial={false} custom={glide}>
                        {entries.map(({ item, index }) => (
                          <motion.button
                            layout={glide ? 'position' : false}
                            key={item.id}
                            id={`${inputId}-${item.id}`}
                            className="relative flex min-h-[34px] w-full cursor-pointer items-center gap-2.5 rounded-control border-0 bg-transparent px-2 text-left text-ink max-[480px]:gap-2 max-[340px]:px-1.5"
                            type="button"
                            role="option"
                            aria-selected={index === safeActiveIndex}
                            onClick={() => choose(item)}
                            onPointerMove={(event) => {
                              // Ignore the synthetic moves browsers send while the list scrolls under a still pointer.
                              if (
                                event.clientX === lastPointer.current.x &&
                                event.clientY === lastPointer.current.y
                              )
                                return
                              lastPointer.current = { x: event.clientX, y: event.clientY }
                              if (index !== safeActiveIndex) {
                                pointer.current = true
                                setActiveIndex(index)
                              }
                            }}
                            variants={rowExit}
                            initial={reduced ? false : { opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit="exit"
                            transition={
                              reduced
                                ? { duration: 0 }
                                : { default: enter, layout: motionTokens.spring.smooth }
                            }
                          >
                            <span
                              className="grid size-4 flex-none place-items-center text-ink-3 transition-[color] duration-fast ease-standard motion-reduce:transition-none [&_svg]:size-4"
                              aria-hidden="true"
                            >
                              {item.icon ?? <CommandIcon width={16} height={16} />}
                            </span>
                            <span className="flex min-w-0 flex-1 items-baseline gap-2">
                              <strong className="block max-w-full flex-none truncate text-(length:--text-sm) font-medium">
                                {item.label}
                              </strong>
                              {item.description && (
                                <small className="block min-w-0 truncate text-(length:--text-xs) text-ink-3">
                                  {item.description}
                                </small>
                              )}
                            </span>
                            {item.shortcut && (
                              <kbd
                                className={cn(
                                  key,
                                  'h-[18px] min-w-[18px] rounded-chip border-transparent bg-hover px-1 text-caption',
                                )}
                              >
                                {item.shortcut}
                              </kbd>
                            )}
                          </motion.button>
                        ))}
                      </AnimatePresence>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                className="grid justify-items-center gap-1 px-3 pt-[26px] pb-7 text-center"
                initial={
                  reduced
                    ? false
                    : { opacity: 0, y: 6, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : { opacity: 0, y: -4, transition: leave }
                }
                transition={enter}
              >
                <span className="mb-[5px] grid size-8 place-items-center text-ink-3">
                  <Search width={20} height={20} aria-hidden="true" />
                </span>
                <strong className="text-(length:--text-sm) font-medium">{labels.emptyTitle}</strong>
                <small className="text-(length:--text-xs) text-ink-3">{labels.emptyHint}</small>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

export default CommandPalette
