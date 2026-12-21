'use client'
import { Search, X as Xmark } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { forwardRef, useId, useRef } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'
export interface SearchFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'size'
> {
  label: string
  /** Keeps the label for screen readers only, for a field whose row already says what it is. */
  labelHidden?: boolean
  /** `sm` sits on the 32px control height, for toolbars and dense rows. */
  size?: 'sm' | 'md'
  value: string
  onValueChange: (value: string) => void
  /** Names the clear button. */
  clearLabel?: string
  /** Shown in the clear button's slot while the field is empty, such as a key hint. */
  hint?: ReactNode
}
export const SearchField = forwardRef<HTMLInputElement, SearchFieldProps>(function SearchField(
  {
    label,
    labelHidden = false,
    size = 'md',
    value,
    onValueChange,
    clearLabel = 'Clear search',
    hint,
    id,
    className,
    ...props
  },
  ref,
) {
  const generated = useId()
  const controlId = id ?? generated
  const reduced = useReducedMotion()
  const inputRef = useRef<HTMLInputElement | null>(null)
  const setRefs = (node: HTMLInputElement | null) => {
    inputRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }
  // Clearing returns focus to the field, since the clear button unmounts under the pointer.
  function clear() {
    onValueChange('')
    inputRef.current?.focus()
  }
  return (
    <div className={cn('grid min-w-0', !labelHidden && 'gap-2')}>
      <label
        htmlFor={controlId}
        className={labelHidden ? 'sr-only' : 'text-sm leading-body font-medium tracking-body'}
      >
        {label}
      </label>
      {/* Focus darkens the border; the shell never changes size. */}
      <div
        className={cn(
          'group/shell flex items-center gap-2 rounded-control border border-line-strong bg-surface transition-[border-color] duration-fast ease-standard focus-within:border-ink hover:border-ink motion-reduce:transition-none',
          size === 'sm' ? 'min-h-control-sm pr-1 pl-2.5' : 'min-h-control-md px-3',
        )}
        data-filled={value ? 'true' : undefined}
      >
        {/* The glass wakes up with the field: muted at rest, full contrast while searching. */}
        <Search
          width={size === 'sm' ? 16 : 18}
          height={size === 'sm' ? 16 : 18}
          className="flex-[0_0_auto] text-ink-3 transition-[color] duration-fast ease-standard group-focus-within/shell:text-ink group-data-[filled=true]/shell:text-ink motion-reduce:transition-none"
          aria-hidden="true"
        />
        <input
          {...props}
          ref={setRefs}
          id={controlId}
          type="search"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          className={cn(
            'w-full min-w-0 border-0 bg-transparent text-(length:--text-sm) tracking-body text-ink outline-none placeholder:text-ink-3 [&::-webkit-search-cancel-button]:hidden',
            className,
          )}
        />
        {/* The clear button has a reserved slot, so the field never changes width when it appears or leaves. A hint (a
            key cap) holds the slot while the field is empty and gives it to the button once there is text. */}
        <span className="relative grid h-6 min-w-6 flex-[0_0_auto] place-items-center">
          {hint != null && !value ? hint : null}
          <AnimatePresence initial={false}>
            {value ? (
              <motion.button
                key="clear"
                type="button"
                className="absolute inset-y-0 right-0 grid size-6 flex-[0_0_auto] place-items-center rounded-button border-0 bg-transparent text-ink-3 [transition:background-color_var(--duration-fast)_var(--ease-standard),color_var(--duration-fast)_var(--ease-standard)] hover:bg-hover hover:text-ink motion-reduce:transition-none"
                tabIndex={0}
                onClick={clear}
                aria-label={clearLabel}
                initial={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, scale: 0.8, filter: `blur(${motionTokens.blur.subtle}px)` }
                }
                animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                exit={
                  reduced
                    ? { opacity: 0, transition: { duration: 0 } }
                    : {
                        opacity: 0,
                        scale: 0.8,
                        filter: `blur(${motionTokens.blur.subtle}px)`,
                        transition: {
                          duration: motionTokens.duration.instant,
                          ease: [...motionTokens.ease.standard],
                        },
                      }
                }
                whileTap={
                  reduced
                    ? undefined
                    : {
                        scale: 0.96,
                        transition: {
                          duration: motionTokens.duration.instant,
                          ease: [...motionTokens.ease.standard],
                        },
                      }
                }
                transition={
                  reduced
                    ? { duration: motionTokens.duration.instant }
                    : {
                        ...motionTokens.spring.snappy,
                        opacity: { duration: motionTokens.duration.fast },
                        filter: { duration: motionTokens.duration.fast },
                      }
                }
              >
                <Xmark width={16} height={16} aria-hidden="true" />
              </motion.button>
            ) : null}
          </AnimatePresence>
        </span>
      </div>
    </div>
  )
})
