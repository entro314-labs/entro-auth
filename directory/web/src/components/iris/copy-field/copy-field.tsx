'use client'

import { Eye, EyeOff } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useId, useState } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'
import { CopyButton } from '../copy-button/copy-button'

export interface CopyFieldProps {
  /** The value shown and copied: a token, an ID, a URL, a connection string. */
  value: string
  label?: string
  description?: string
  /** Hides the value behind dots with a reveal button; copying still copies the real value. */
  masked?: boolean
  /** Seconds a revealed value stays visible before it hides again; 0 keeps it shown. */
  revealFor?: number
  /** Text after the value is copied. */
  copiedLabel?: string
  size?: 'sm' | 'md'
  onCopied?: () => void
  className?: string
}

const DOTS = '•'.repeat(16)
const { duration, ease, blur } = motionTokens

/**
 * A read-only value with a copy button, such as an API key, a cell's connection string or a webhook
 * URL. Masked values reveal on request and hide again on their own.
 */
export function CopyField({
  value,
  label,
  description,
  masked = false,
  revealFor = 20,
  copiedLabel,
  size = 'md',
  onCopied,
  className,
}: CopyFieldProps) {
  const id = useId()
  const reduced = useReducedMotion() ?? false
  const [revealed, setRevealed] = useState(false)
  const hidden = masked && !revealed

  useEffect(() => {
    if (!revealed || revealFor <= 0) return
    const timer = window.setTimeout(() => {
      setRevealed(false)
    }, revealFor * 1000)
    return () => {
      window.clearTimeout(timer)
    }
  }, [revealed, revealFor])

  return (
    <div className={cn('grid min-w-0', className)}>
      {label ? (
        <span id={`${id}-label`} className="mb-2 text-sm leading-body font-medium text-ink">
          {label}
        </span>
      ) : null}
      {/* A read-only well on the inset ground, so it reads as a value to take, not a field to fill. */}
      <div
        role="group"
        aria-labelledby={label ? `${id}-label` : undefined}
        aria-describedby={description ? `${id}-description` : undefined}
        className={cn(
          'flex min-w-0 items-center gap-1 rounded-control border border-line bg-inset pr-1 pl-3',
          size === 'sm' ? 'min-h-control-sm' : 'min-h-control-md',
        )}
      >
        <span className="relative grid min-w-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.code
              key={hidden ? 'hidden' : 'shown'}
              className={cn(
                'truncate font-code text-label-sm leading-5 text-ink [grid-area:1/1]',
                hidden && 'tracking-widest text-ink-2',
              )}
              initial={reduced ? { opacity: 0 } : { opacity: 0, filter: `blur(${blur.subtle}px)` }}
              animate={{ opacity: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, transition: { duration: duration.instant } }}
              transition={
                reduced ? { duration: 0 } : { duration: duration.standard, ease: [...ease.enter] }
              }
              // Hidden values are not read out either; the reveal button says what is there.
              aria-hidden={hidden || undefined}
            >
              {hidden ? DOTS : value}
            </motion.code>
          </AnimatePresence>
          {hidden ? <span className="sr-only">Value hidden</span> : null}
        </span>
        {masked ? (
          <button
            type="button"
            aria-pressed={revealed}
            aria-label={revealed ? 'Hide value' : 'Show value'}
            onClick={() => {
              setRevealed((current) => !current)
            }}
            className="grid size-7 flex-none cursor-pointer place-items-center rounded-button border-0 bg-transparent text-ink-2 transition-[background-color,color] duration-fast ease-standard hover:bg-hover hover:text-ink motion-reduce:transition-none"
          >
            {revealed ? (
              <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
        ) : null}
        <CopyButton
          value={value}
          iconOnly
          variant="plain"
          label={label ? `Copy ${label.toLowerCase()}` : 'Copy value'}
          copiedLabel={copiedLabel}
          onCopied={onCopied}
        />
      </div>
      {description ? (
        <span id={`${id}-description`} className="block pt-2 text-xs leading-body text-ink-3">
          {description}
        </span>
      ) : null}
    </div>
  )
}

export default CopyField
