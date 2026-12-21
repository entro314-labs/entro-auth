'use client'

import { ArrowUpRight, Check } from 'lucide-react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { forwardRef, useId, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { motionTokens } from '../../lib/motion-tokens'
import { ProvidedLink } from '../../lib/provider'
import { cn } from '../../lib/utils'
import { Button } from '../../button/button'
import SegmentedControl from '../../segmented-control/segmented-control'

export type SiteFooterVariant = 'columns' | 'minimal' | 'logo'

export interface SiteFooterLink {
  label: string
  href?: string
  /** Opens in a new tab and shows an outward arrow. */
  external?: boolean
}

export interface SiteFooterColumn {
  title: string
  links: SiteFooterLink[]
}

export interface SiteFooterNewsletter {
  title?: string
  description?: string
  placeholder?: string
  /**
   * Called with a valid address. Throw or reject to show an error; resolve to show the subscribed
   * state.
   */
  onSubscribe?: (email: string) => void | Promise<void>
}

/** The footer's own words, for an interface that is not in English. */
export interface SiteFooterLabels {
  /** Names the footer's link navigation. */
  navigation: string
  /** Names the list of legal links. */
  legal: string
  /** Names the list of social links. */
  social: string
  /** The copyright line, given the year and the brand name. */
  copyright: (year: number, brand: string) => string
  /** The newsletter's hidden field label. */
  email: string
  subscribe: string
  subscribed: string
  /** Shown when the field is empty on submit. */
  emailMissing: string
  /** Shown when the address does not look like one. */
  emailInvalid: string
  /** Shown when `onSubscribe` rejects. */
  subscribeFailed: string
  /** Shown once subscribed, given the address. */
  confirm: (email: string) => string
}

const defaultLabels: SiteFooterLabels = {
  navigation: 'Footer',
  legal: 'Legal',
  social: 'Social',
  copyright: (year, brand) => `© ${year} ${brand}`,
  email: 'Email address',
  subscribe: 'Subscribe',
  subscribed: 'Subscribed',
  emailMissing: 'Enter your email address',
  emailInvalid: "That email doesn't look right",
  subscribeFailed: "We couldn't subscribe you. Try again in a moment",
  confirm: (email) => `Check ${email} to confirm`,
}

export interface SiteFooterProps {
  /**
   * `columns` pairs a newsletter with link columns, `minimal` is one quiet row, `logo` ends in a
   * large fading brand wordmark.
   */
  variant?: SiteFooterVariant
  brand?: { name: string; href?: string; mark?: ReactNode }
  /** One short line under the brand. */
  tagline?: string
  columns?: SiteFooterColumn[]
  /** Links for the minimal variant. Defaults to the first link of each column. */
  links?: SiteFooterLink[]
  /** Small links beside the copyright, such as Privacy and Terms. */
  legal?: SiteFooterLink[]
  socials?: SiteFooterLink[]
  /** Newsletter signup. Pass null to hide it. */
  newsletter?: SiteFooterNewsletter | null
  /** A system status link. Pass null to hide it. */
  status?: { label: string; tone?: 'success' | 'warning' | 'danger'; href?: string } | null
  /** Year in the copyright line. */
  year?: number
  /**
   * Called for every link that is pressed. Links without an href render as buttons and only call
   * this.
   */
  onNavigate?: (link: SiteFooterLink) => void
  labels?: Partial<SiteFooterLabels>
  className?: string
}

type Bezier = [number, number, number, number]
const enter = [...motionTokens.ease.enter] as Bezier

export const siteFooterExampleColumns: SiteFooterColumn[] = [
  {
    title: 'Library',
    links: [
      { label: 'Components' },
      { label: 'Blocks' },
      { label: 'AI interface' },
      { label: 'Charts' },
    ],
  },
  {
    title: 'Guides',
    links: [
      { label: 'Install' },
      { label: 'Brand book' },
      { label: 'Writing rules' },
      { label: 'Motion' },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'Changelog' },
      { label: 'Registry' },
      { label: 'Card guidelines' },
      { label: 'Tokens' },
    ],
  },
]
const exampleLegal: SiteFooterLink[] = [{ label: 'License' }, { label: 'Credits' }]
const exampleSocials: SiteFooterLink[] = [
  { label: 'Repository', external: true },
  { label: 'Releases', external: true },
]
const linkClass =
  'group/link inline-flex cursor-pointer items-center gap-[3px] bg-transparent py-0.5 text-left text-sm/[inherit] text-ink-2 no-underline transition-[color] duration-fast ease-standard hover:text-ink focus-visible:text-ink active:text-ink motion-reduce:transition-none'
const inlineList = 'flex flex-wrap items-center gap-x-4 gap-y-1'
const copyright = 'text-sm/[inherit] text-ink-3'
const ends = 'flex flex-wrap items-center gap-x-5 gap-y-2'
const statusTone = {
  success: '[--tone:var(--green)]',
  warning: '[--tone:var(--orange)]',
  danger: '[--tone:var(--red)]',
} as const
/** Read once when the module loads, so rendering stays pure. */
const CURRENT_YEAR = new Date().getFullYear()
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function FooterLink({
  link,
  onNavigate,
  className,
}: {
  link: SiteFooterLink
  onNavigate?: (link: SiteFooterLink) => void
  className?: string
}) {
  const content = (
    <>
      {link.label}
      {link.external && (
        <ArrowUpRight
          className="text-ink-3 transition-transform duration-fast ease-standard group-hover/link:translate-x-px group-hover/link:-translate-y-px motion-reduce:transition-none"
          size={13}
          strokeWidth={2}
          aria-hidden="true"
        />
      )}
    </>
  )
  const onClick = () => onNavigate?.(link)
  if (link.href)
    return (
      <ProvidedLink
        className={className ?? linkClass}
        href={link.href}
        onClick={onClick}
        {...(link.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {content}
      </ProvidedLink>
    )
  return (
    <button type="button" className={className ?? linkClass} onClick={onClick}>
      {content}
    </button>
  )
}

/**
 * Email signup that validates in place, keeps its width while the button morphs, and confirms
 * without a toast.
 */
function Newsletter({
  title,
  description,
  placeholder = 'you@example.com',
  onSubscribe,
  labels,
}: SiteFooterNewsletter & { labels: SiteFooterLabels }) {
  const id = useId()
  const reduced = !!useReducedMotion()
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)

  const validate = (value: string) =>
    !value.trim() ? labels.emailMissing : EMAIL.test(value.trim()) ? null : labels.emailInvalid

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (state !== 'idle') return
    setTouched(true)
    const problem = validate(email)
    setError(problem)
    if (problem) return
    setState('loading')
    try {
      await (onSubscribe
        ? onSubscribe(email.trim())
        : new Promise((resolve) => setTimeout(resolve, 900)))
      setState('done')
    } catch {
      setState('idle')
      setError(labels.subscribeFailed)
    }
  }

  const message = state === 'done' ? labels.confirm(email.trim()) : (error ?? description)
  const tone = state === 'done' ? 'success' : error ? 'error' : 'hint'

  return (
    <form
      className="mt-5 grid max-w-[400px] gap-2 @max-[520px]/site-footer:max-w-none"
      onSubmit={submit}
      noValidate
      aria-labelledby={title ? `${id}-title` : undefined}
    >
      {title && (
        <h2 id={`${id}-title`} className="text-sm/[inherit] font-medium">
          {title}
        </h2>
      )}
      <div
        className={cn(
          'flex h-control-md items-center gap-2 rounded-control border border-line bg-surface py-[3px] pr-[3px] pl-4 transition-[border-color] duration-fast ease-standard focus-within:border-line-strong motion-reduce:transition-none',
          error && 'border-red focus-within:border-red',
        )}
        data-invalid={error ? '' : undefined}
        data-done={state === 'done' ? '' : undefined}
      >
        <label className="sr-only" htmlFor={`${id}-email`}>
          {labels.email}
        </label>
        <input
          id={`${id}-email`}
          className={cn(
            'w-full min-w-0 flex-1 bg-transparent text-sm/[inherit] text-ink placeholder:text-ink-3',
            state === 'done' && 'text-ink-2',
          )}
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder={placeholder}
          value={email}
          readOnly={state !== 'idle'}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-message`}
          onChange={(event) => {
            setEmail(event.target.value)
            if (touched) setError(validate(event.target.value))
          }}
          onBlur={() => {
            if (email) {
              setTouched(true)
              setError(validate(email))
            }
          }}
        />
        <Button
          type="submit"
          size="sm"
          variant="primary"
          loading={state === 'loading'}
          className="flex-none"
          aria-disabled={state === 'done' || undefined}
        >
          {state === 'done' ? (
            <>
              <Check size={15} strokeWidth={2.25} aria-hidden="true" />
              {labels.subscribed}
            </>
          ) : (
            labels.subscribe
          )}
        </Button>
      </div>
      <div className="relative min-h-5" id={`${id}-message`} aria-live="polite">
        <AnimatePresence initial={false} mode="popLayout">
          {message && (
            <motion.p
              key={message}
              className={cn(
                'text-xs/5 text-ink-3',
                tone === 'error' && 'text-red',
                tone === 'success' && 'text-green',
              )}
              data-tone={tone}
              role={tone === 'error' ? 'alert' : undefined}
              initial={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: 4, filter: `blur(${motionTokens.blur.subtle}px)` }
              }
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0 } }
                  : {
                      opacity: 0,
                      y: -4,
                      filter: `blur(${motionTokens.blur.subtle}px)`,
                      transition: { duration: motionTokens.duration.instant },
                    }
              }
              transition={{ duration: reduced ? 0 : motionTokens.duration.standard, ease: enter }}
            >
              {message}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </form>
  )
}

const footerClass =
  'relative @container/site-footer overflow-hidden border-t border-line bg-page px-(--footer-pad) pt-12 pb-6 font-body tracking-body text-ink [--footer-pad:--spacing(6)]'
const minimalRow = 'flex flex-wrap items-center justify-between gap-x-6 gap-y-3'

const DEFAULT_STATUS: NonNullable<SiteFooterProps['status']> = {
  label: 'All systems normal',
  tone: 'success',
}
const DEFAULT_NEWSLETTER: NonNullable<SiteFooterProps['newsletter']> = {
  title: 'Get the release notes',
  description: 'One email per release. Unsubscribe anytime.',
}
const DEFAULT_BRAND: NonNullable<SiteFooterProps['brand']> = { name: 'Iris UI' }

/**
 * A website footer in three layouts: link columns with a newsletter signup, a single quiet row, and
 * a closing variant where the brand name rises in as an oversized wordmark, cropped by the bottom
 * edge and fading into the page.
 */
export const SiteFooter = forwardRef<HTMLElement, SiteFooterProps>(function SiteFooter(
  {
    variant = 'columns',
    brand = DEFAULT_BRAND,
    tagline = 'Interface components that move with intent.',
    columns = siteFooterExampleColumns,
    links,
    legal = exampleLegal,
    socials = exampleSocials,
    newsletter = DEFAULT_NEWSLETTER,
    status = DEFAULT_STATUS,
    year = CURRENT_YEAR,
    onNavigate,
    labels: givenLabels,
    className,
  },
  ref,
) {
  const labels = { ...defaultLabels, ...givenLabels }
  const reduced = !!useReducedMotion()
  const brandNode = (
    <FooterLink
      link={{ label: brand.name, href: brand.href }}
      onNavigate={onNavigate}
      className="cursor-pointer bg-transparent text-base/[inherit] font-medium text-ink no-underline"
    />
  )
  const brandWithMark = (
    <span className="inline-flex items-center gap-2">
      {brand.mark}
      {brandNode}
    </span>
  )
  const statusClass = cn(
    'inline-flex cursor-pointer items-center gap-2 bg-transparent py-0.5 text-sm/[inherit] text-ink-2 no-underline hover:text-ink',
    statusTone[status?.tone ?? 'success'],
  )
  const statusDot = (
    <span
      className="size-[7px] rounded-full bg-(--tone) shadow-[0_0_0_3px_color-mix(in_oklab,var(--tone)_18%,transparent)]"
      aria-hidden="true"
    />
  )
  const statusNode =
    status &&
    (status.href ? (
      <ProvidedLink
        className={statusClass}
        href={status.href}
        data-tone={status.tone ?? 'success'}
        onClick={() => onNavigate?.({ label: status.label, href: status.href })}
      >
        {statusDot}
        {status.label}
      </ProvidedLink>
    ) : (
      <button
        type="button"
        className={statusClass}
        data-tone={status.tone ?? 'success'}
        onClick={() => onNavigate?.({ label: status.label })}
      >
        {statusDot}
        {status.label}
      </button>
    ))
  const socialNode = socials.length > 0 && (
    <ul className={inlineList} aria-label={labels.social}>
      {socials.map((link) => (
        <li key={link.label}>
          <FooterLink link={link} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  )
  const legalRow = (
    <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line-soft pt-5 @max-[520px]/site-footer:flex-col @max-[520px]/site-footer:items-start">
      <div className={ends}>
        <span className={copyright}>{labels.copyright(year, brand.name)}</span>
        {legal.length > 0 && (
          <ul className={inlineList} aria-label={labels.legal}>
            {legal.map((link) => (
              <li key={link.label}>
                <FooterLink link={link} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={ends}>
        {statusNode}
        {socialNode}
      </div>
    </div>
  )
  const columnNav = (
    <nav
      className="grid grid-cols-3 gap-6 @max-[520px]/site-footer:grid-cols-2 @max-[520px]/site-footer:gap-x-4 @max-[520px]/site-footer:gap-y-8"
      aria-label={labels.navigation}
    >
      {columns.map((column) => (
        <div key={column.title}>
          <h2 className="mb-3 text-sm/[inherit] font-medium">{column.title}</h2>
          <ul className="grid gap-2">
            {column.links.map((link) => (
              <li key={link.label}>
                <FooterLink link={link} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )

  if (variant === 'minimal') {
    const rowLinks =
      links ??
      columns
        .map((column) => column.links[0])
        .filter((link): link is SiteFooterLink => Boolean(link))
        .concat(legal.slice(0, 2))
    return (
      <footer ref={ref} className={cn(footerClass, 'pt-8 pb-6', className)}>
        <div className={minimalRow}>
          {brandWithMark}
          <nav aria-label={labels.navigation}>
            <ul className={inlineList}>
              {rowLinks.map((link) => (
                <li key={link.label}>
                  <FooterLink link={link} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className={cn(minimalRow, 'mt-6 border-t border-line-soft pt-5')}>
          <span className={copyright}>
            {labels.copyright(year, brand.name)}. {tagline}
          </span>
          <div className={ends}>
            {statusNode}
            {socialNode}
          </div>
        </div>
      </footer>
    )
  }

  return (
    <footer ref={ref} className={cn(footerClass, variant === 'logo' && 'pb-0', className)}>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-12 @max-[760px]/site-footer:grid-cols-1 @max-[760px]/site-footer:gap-10">
        <div className="grid min-w-0 content-start gap-3">
          {brandWithMark}
          {tagline && <p className="max-w-[320px] text-sm leading-body text-ink-2">{tagline}</p>}
          {newsletter && variant === 'columns' && <Newsletter {...newsletter} labels={labels} />}
        </div>
        {columnNav}
      </div>
      {legalRow}
      {variant === 'logo' && (
        <motion.div
          className="pointer-events-none -mx-(--footer-pad) mt-10 mask-[linear-gradient(to_bottom,#000_18%,transparent_96%)]"
          aria-hidden="true"
          initial={reduced ? false : { opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: reduced ? 0 : 0.9, ease: enter }}
        >
          {/* The brand name, oversized and set low, fading toward the bottom edge. */}
          {/* tokens-allow: the oversized wordmark is set tighter than display text so it fills the width */}
          <div className="block w-full overflow-hidden text-center font-display text-[clamp(96px,24vw,300px)]/[.78] font-semibold tracking-[-.055em] whitespace-nowrap text-[color-mix(in_oklab,var(--ink)_9%,transparent)]">
            {brand.name}
          </div>
        </motion.div>
      )}
    </footer>
  )
})

SiteFooter.displayName = 'SiteFooter'

const variantOptions = [
  { value: 'columns', label: 'Columns' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'logo', label: 'Logo' },
]

/** Preview: the footer with a switch between its three layouts and a note of the last link pressed. */
export function SiteFooterBlock({ variant: initial = 'columns' }: { variant?: SiteFooterVariant }) {
  const [variant, setVariant] = useState<SiteFooterVariant>(initial)
  const [last, setLast] = useState<string | null>(null)
  const reduced = !!useReducedMotion()
  const contentRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number | null>(null)
  // The frame springs between layout heights instead of snapping; the new layout fades in where it sits.
  useLayoutEffect(() => {
    const node = contentRef.current
    if (!node) return
    setHeight(node.offsetHeight)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setHeight(node.offsetHeight))
    observer.observe(node)
    return () => observer.disconnect()
  }, [variant])
  return (
    <div className="grid w-full justify-items-center gap-4">
      <SegmentedControl
        label="Footer layout"
        options={variantOptions}
        value={variant}
        onValueChange={(value) => setVariant(value as SiteFooterVariant)}
      />
      <div className="w-full overflow-hidden rounded-window border border-line bg-page">
        <motion.div
          className="overflow-hidden"
          initial={false}
          animate={{ height: height ?? 'auto' }}
          transition={reduced ? { duration: 0 } : motionTokens.spring.smooth}
        >
          <motion.div
            ref={contentRef}
            key={variant}
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: motionTokens.duration.standard, ease: enter }}
          >
            <SiteFooter
              variant={variant}
              onNavigate={(link) => setLast(link.label)}
              className="border-t-0"
            />
          </motion.div>
        </motion.div>
      </div>
      <p className="sr-only" aria-live="polite">
        {last ? `Opened ${last}` : ''}
      </p>
    </div>
  )
}

export default SiteFooterBlock
