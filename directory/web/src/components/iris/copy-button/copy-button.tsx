'use client'

import { CircleAlert, Copy } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

import { motionTokens } from '../lib/motion-tokens'
import { useCopyFeedback } from '../lib/use-copy-feedback'
import { cn } from '../lib/utils'

export interface CopyButtonProps {
  value: string
  label?: string
  /** Text shown once the value is on the clipboard. */
  copiedLabel?: string
  /**
   * Text shown when the clipboard refuses the value ("Failed" by default). When given, it is also
   * what the live region announces after the label, in place of "Could not copy".
   */
  failedLabel?: string
  className?: string
  iconOnly?: boolean
  variant?: 'outline' | 'plain'
  disabled?: boolean
  onCopied?: () => void
}

/**
 * Copy feedback is quick and quiet: the old icon and word fade out fast while the new ones fade in,
 * with no blur and no per-letter motion. The label cell reserves its widest state, so the button
 * never changes width.
 */
const ease = [...motionTokens.ease.standard] as [number, number, number, number]
const show = { duration: motionTokens.duration.fast, ease } as const
const hide = { duration: motionTokens.duration.instant, ease } as const
const instant = { duration: 0 } as const

/** The success tick draws itself in one short stroke. */
function DrawnCheck({ reduced }: { reduced: boolean }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <motion.path
        d="M4 12l5 5L20 6"
        initial={reduced ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: motionTokens.duration.standard, ease, delay: 0.04 }}
      />
    </svg>
  )
}

export function CopyButton({
  value,
  label = 'Copy',
  copiedLabel = 'Copied',
  failedLabel,
  className,
  iconOnly = false,
  variant = 'outline',
  disabled,
  onCopied,
}: CopyButtonProps) {
  const { state, copy } = useCopyFeedback()
  const reduced = useReducedMotion() ?? false
  const text =
    state === 'copied' ? copiedLabel : state === 'error' ? (failedLabel ?? 'Failed') : label

  async function handleCopy() {
    if (await copy(value)) onCopied?.()
  }

  // Width never changes: the label cell reserves its widest state while icon and letters crossfade inside it. Press releases on the spring curve.
  return (
    <>
      <button
        type="button"
        className={cn(
          'inline-flex min-h-control-sm w-max max-w-full cursor-pointer items-center justify-center gap-2 rounded-button border border-line bg-surface px-3 text-sm/[inherit] font-medium text-ink [-webkit-tap-highlight-color:transparent] [transition:background-color_var(--duration-fast)_var(--ease-standard),border-color_var(--duration-fast)_var(--ease-standard),color_var(--duration-fast)_var(--ease-standard),transform_var(--duration-spring)_var(--ease-spring)] disabled:cursor-not-allowed disabled:opacity-50',
          'enabled:active:duration-[var(--duration-fast),var(--duration-fast),var(--duration-fast),var(--duration-instant)] enabled:active:ease-standard motion-reduce:transition-none motion-reduce:enabled:active:transform-none',
          iconOnly
            ? 'w-control-sm px-0 enabled:active:transform-[scale(.96)]'
            : 'enabled:active:transform-[scale(.97)]',
          variant === 'plain'
            ? 'border-transparent bg-transparent text-ink-2 enabled:hover:border-transparent enabled:hover:bg-hover enabled:hover:text-ink'
            : 'enabled:hover:border-line-strong enabled:hover:bg-hover',
          className,
        )}
        onClick={() => {
          void handleCopy()
        }}
        aria-label={label}
        data-copy-state={state}
        disabled={disabled}
      >
        <span className="relative grid size-4 flex-none" aria-hidden="true">
          <AnimatePresence initial={false}>
            {/* Each icon carries its own color, so the outgoing glyph never tints on its way out. */}
            <motion.span
              key={state}
              className="absolute inset-0 grid place-items-center data-[state=copied]:text-green data-[state=error]:text-red"
              data-state={state}
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: reduced ? instant : hide }}
              transition={reduced ? instant : show}
            >
              {state === 'copied' ? (
                <DrawnCheck reduced={reduced} />
              ) : state === 'error' ? (
                <CircleAlert size={16} strokeWidth={1.75} />
              ) : (
                <Copy size={16} strokeWidth={1.75} />
              )}
            </motion.span>
          </AnimatePresence>
        </span>
        {!iconOnly && (
          <span className="grid min-w-0 text-left whitespace-nowrap" aria-hidden="true">
            <span className="invisible col-start-1 row-start-1">{label}</span>
            <span className="invisible col-start-1 row-start-1">{copiedLabel}</span>
            <span className="invisible col-start-1 row-start-1">{failedLabel ?? 'Failed'}</span>
            <AnimatePresence initial={false}>
              <motion.span
                key={text}
                className="col-start-1 row-start-1 justify-self-start"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: reduced ? instant : hide }}
                transition={reduced ? instant : show}
              >
                {text}
              </motion.span>
            </AnimatePresence>
          </span>
        )}
      </button>
      <output className="sr-only" aria-live="polite">
        {state === 'idle'
          ? ''
          : state === 'error'
            ? `${label}: ${failedLabel ?? 'Could not copy'}`
            : `${label}: ${copiedLabel}`}
      </output>
    </>
  )
}
