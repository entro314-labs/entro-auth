'use client'

import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Transition } from 'motion/react'
import { createContext, useCallback, useContext, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { usePointerFocus } from '../lib/use-pointer-focus'
import { cn } from '../lib/utils'
import { Button } from '../button/button'

/* While the layers leave, clicks pass through, so the trigger can reopen the dialog mid-exit. */
const overlayClass =
  'fixed inset-0 z-50 bg-scrim backdrop-blur-[7px] data-closed:pointer-events-none!'
/* Centered with auto margins (like a native modal dialog) so transform stays free for the entrance spring. */
const layerClass =
  'fixed inset-0 z-51 m-auto h-fit max-h-[calc(100dvh-var(--space-8))] w-[min(calc(100vw-var(--space-8)),var(--dialog-width))] text-ink focus:outline-none data-closed:pointer-events-none!'
/* The panel a dialog draws for its content. A bare dialog leaves it to what it holds. */
const panelClass = 'overflow-auto rounded-surface border border-line bg-surface shadow-floating'
/* Motion animates both layers. These keyframes only run when DialogContent sits under a bare Base UI root. */
const overlayKeyframes =
  'data-closed:animate-dialog-overlay-out data-open:animate-dialog-overlay-in motion-reduce:data-closed:animate-dialog-overlay-fade-out motion-reduce:data-open:animate-dialog-fade-in'
const contentKeyframes =
  'data-closed:animate-dialog-content-out data-open:animate-dialog-content-in motion-reduce:data-closed:animate-dialog-content-fade-out motion-reduce:data-open:animate-dialog-fade-in'

/**
 * Mirrors the open state so the content can stay mounted while it animates out, and retarget
 * mid-flight if it is reopened or closed early.
 */
const OpenContext = createContext<boolean | null>(null)

export function Dialog({
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  ...props
}: DialogPrimitive.Root.Props) {
  const [uncontrolled, setUncontrolled] = useState(defaultOpen)
  const open = openProp ?? uncontrolled
  const setOpen = useCallback(
    (next: boolean, details: DialogPrimitive.Root.ChangeEventDetails) => {
      if (openProp === undefined) setUncontrolled(next)
      onOpenChange?.(next, details)
    },
    [openProp, onOpenChange],
  )
  return (
    <OpenContext.Provider value={open}>
      <DialogPrimitive.Root {...props} open={open} onOpenChange={setOpen} />
    </OpenContext.Provider>
  )
}

export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

export type DialogSize = 'sm' | 'md' | 'lg' | 'xl'

export interface DialogContentProps extends DialogPrimitive.Popup.Props {
  title: string
  description?: string
  /**
   * Width: 360px for a short question, 440px by default, 560px for a form, 720px for a table or a
   * preview.
   */
  size?: DialogSize
  children: ReactNode
  /** Accessible name of the close button. */
  closeLabel?: string
  /**
   * The dialog's actions, pinned to its lower edge while the content scrolls under them, so a tall
   * form keeps its buttons in reach. Not drawn in a bare dialog.
   */
  footer?: ReactNode
  /**
   * Draws no panel, header or close button: the content is the whole surface, such as a command
   * palette that has its own frame. The title and description still name the dialog for screen
   * readers, and Escape and a press outside still close it.
   */
  bare?: boolean
}

/**
 * Each size sets the width the panel grows to; below it the panel keeps a margin from the screen
 * edges.
 */
const sizes: Record<DialogSize, string> = {
  sm: '[--dialog-width:360px]',
  md: '[--dialog-width:440px]',
  lg: '[--dialog-width:560px]',
  xl: '[--dialog-width:720px]',
}

const fade: Transition = { duration: motionTokens.duration.instant }
const leave: Transition = {
  duration: motionTokens.duration.fast,
  ease: [...motionTokens.ease.standard],
}

/**
 * When the title or description changes while open, the new copy rises in and the old copy leaves
 * upward.
 */
function SwapText({ text, className }: { text: string; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <AnimatePresence mode="popLayout" initial={false}>
      <motion.span
        key={text}
        className={cn('block', className)}
        initial={
          reduced ? false : { opacity: 0, y: '0.3em', filter: `blur(${motionTokens.blur.soft}px)` }
        }
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={
          reduced
            ? { opacity: 0, transition: { duration: 0 } }
            : {
                opacity: 0,
                y: '-0.3em',
                filter: `blur(${motionTokens.blur.subtle}px)`,
                transition: {
                  duration: motionTokens.duration.fast,
                  ease: [...motionTokens.ease.standard],
                },
              }
        }
        transition={{
          duration: motionTokens.duration.standard,
          ease: [...motionTokens.ease.enter],
        }}
      >
        {text}
      </motion.span>
    </AnimatePresence>
  )
}

export function DialogContent({
  title,
  description,
  size = 'md',
  children,
  closeLabel = 'Close dialog',
  bare = false,
  footer,
  className,
  ...props
}: DialogContentProps) {
  const open = useContext(OpenContext)
  const reduced = useReducedMotion()
  const popup = useRef<HTMLDivElement | null>(null)
  const pointerFocus = usePointerFocus(undefined, popup)
  const body = useRef<HTMLDivElement | null>(null)
  const focus = {
    // Opened from the keyboard or by the page itself, focus goes to the first control of the
    // content: without this it lands on the close button, which comes first in the markup.
    initialFocus: (openType: Parameters<typeof pointerFocus.content.initialFocus>[0]) => {
      const target = pointerFocus.content.initialFocus(openType)
      if (target !== null) return target
      return (
        body.current?.querySelector<HTMLElement>(
          'input:not([type=hidden]):not(:disabled), textarea:not(:disabled), select:not(:disabled), button:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
        ) ?? null
      )
    },
    finalFocus: pointerFocus.content.finalFocus,
  }
  const classes = cn(layerClass, !bare && panelClass, sizes[size], className)
  const inner = bare ? (
    <>
      <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
      {description ? (
        <DialogPrimitive.Description className="sr-only">{description}</DialogPrimitive.Description>
      ) : null}
      {children}
    </>
  ) : (
    <>
      <div className="flex items-start justify-between gap-5 border-b border-line p-6">
        <div>
          {/* Line height sits on the text itself, so a page-level heading reset cannot shrink the title and pull the close button off its line. */}
          <DialogPrimitive.Title className="relative m-0 font-body text-lg leading-body font-medium tracking-body wrap-anywhere">
            <SwapText text={title} className="leading-body" />
          </DialogPrimitive.Title>
          {description ? (
            <DialogPrimitive.Description className="relative mt-2 mb-0 text-sm leading-body wrap-anywhere text-ink-2">
              <SwapText text={description} />
            </DialogPrimitive.Description>
          ) : null}
        </div>
        {/* The negative margin centres the close button on the title's first line. */}
        <DialogPrimitive.Close
          render={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="my-[calc((var(--text-lg)*var(--leading-body)-var(--space-8))/2)] flex-none"
              aria-label={closeLabel}
            />
          }
        >
          <X size={16} strokeWidth={1.75} aria-hidden="true" />
        </DialogPrimitive.Close>
      </div>
      <div ref={body} className="p-6 text-sm leading-body">
        {children}
      </div>
      {footer ? (
        <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface px-6 py-4">
          {footer}
        </div>
      ) : null}
    </>
  )
  // Under a bare Base UI root the open state is unknown here, so CSS keyframes keyed off data-open and data-closed animate the layers instead.
  if (open === null)
    return (
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className={cn(overlayClass, overlayKeyframes)} />
        <DialogPrimitive.Popup
          {...focus}
          {...props}
          ref={popup}
          className={cn(classes, contentKeyframes)}
        >
          {inner}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    )
  // The overlay fades while the dialog rises 8px and scales up on a spring. Closing is shorter and quieter, and starts from wherever
  // the entrance is. Motion owns the exit: the portal stays mounted so Base UI never drops the layers before it finishes.
  return (
    <AnimatePresence>
      {open && (
        <DialogPrimitive.Portal key="dialog" keepMounted>
          <DialogPrimitive.Backdrop
            className={overlayClass}
            render={
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: reduced ? fade : leave }}
                transition={
                  reduced
                    ? fade
                    : {
                        duration: motionTokens.duration.standard,
                        ease: [...motionTokens.ease.enter],
                      }
                }
              />
            }
          />
          <DialogPrimitive.Popup
            {...focus}
            {...props}
            className={classes}
            render={
              <motion.div
                ref={popup}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={
                  reduced
                    ? { opacity: 0, transition: fade }
                    : { opacity: 0, y: 4, scale: 0.98, transition: leave }
                }
                transition={
                  reduced
                    ? fade
                    : {
                        default: motionTokens.spring.smooth,
                        opacity: {
                          duration: motionTokens.duration.fast,
                          ease: [...motionTokens.ease.enter],
                        },
                      }
                }
              />
            }
          >
            {inner}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      )}
    </AnimatePresence>
  )
}
