'use client'

import { ChevronDown, FileCode2 } from 'lucide-react'
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion } from 'motion/react'
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'

import { motionTokens } from '../lib/motion-tokens'
import { cn } from '../lib/utils'

import { CopyButton } from '../copy-button/copy-button'

/** A run of code within a diff row; `change` gives it the word-level add or delete highlight. */
export interface CodePiece {
  text: string
  change?: 'add' | 'del'
}
/** One row of a unified diff: old and new line numbers, its kind, and its pieces. */
export interface DiffRow {
  old: number | null
  cur: number | null
  type: 'ctx' | 'add' | 'del'
  pieces: CodePiece[]
}
/**
 * A coloured run of code from your own highlighter (Shiki, Prism, a language server): its text and
 * the inline style that colours it.
 */
export interface CodeToken {
  text: string
  style?: CSSProperties
}
/** Text on the copy action, before and after copying. */
export interface CodeBlockLabels {
  copy: string
  copied: string
}

export interface CodeBlockProps {
  /** Source shown in the block and copied by the action. */
  code?: string
  /** The source as lines, when it is not one string. Ignored when `code` is set. */
  lines?: string[]
  /**
   * Unified-diff rows. When set, the block shows the diff (with old and new line numbers) instead
   * of the plain source.
   */
  diff?: DiffRow[]
  /** File name displayed in the header. */
  filename?: string
  /** Used for the header label and lightweight syntax highlighting. */
  language?: string
  /** Collapse longer sources to this many lines, with a toggle that expands the rest in place. */
  maxLines?: number
  /** Numbers each line of the source in a gutter. Diffs always number their lines. */
  lineNumbers?: boolean
  /**
   * Wraps long lines instead of scrolling sideways. A wrapped line keeps its number (and its marked
   * or diff bar) on its first row.
   */
  wrap?: boolean
  /**
   * The source as coloured lines from your own highlighter, one array of tokens per line of `code`.
   * They replace the built-in tokenizer's colours; pass `null` while a grammar loads and the block
   * colours the source itself. Not used for a diff.
   */
  tokens?: CodeToken[][] | null
  /** Lines to mark with an accent bar and tint, 1-based; `[from, to]` marks a range. */
  highlightLines?: Array<number | [number, number]>
  /** Text on the copy action. */
  labels?: Partial<CodeBlockLabels>
  /** Called with the copied text after a successful copy. */
  onCopy?: (text: string) => void
}

type TokenKind =
  | 'comment'
  | 'string'
  | 'number'
  | 'keyword'
  | 'type'
  | 'function'
  | 'property'
  | 'tag'
  | 'punctuation'

const keywordPattern =
  /^(?:abstract|as|async|await|break|case|catch|class|const|continue|default|delete|do|else|enum|export|extends|finally|for|from|function|get|if|implements|import|in|instanceof|interface|let|new|of|private|protected|public|readonly|return|set|static|switch|throw|try|type|typeof|var|void|while|with|yield|SELECT|FROM|WHERE|INSERT|UPDATE|DELETE)$/
const literalPattern = /^(?:true|false|null|undefined|NaN|Infinity)$/
/** SQL keywords, matched in any case when the language is `sql`. */
const sqlKeywordPattern =
  /^(?:select|from|where|insert|into|values|update|set|delete|join|left|right|inner|outer|full|on|group|by|order|having|limit|offset|as|and|or|not|in|is|null|like|ilike|between|distinct|union|all|case|when|then|else|end|with|create|table|index|drop|alter|add|primary|key|references|asc|desc|returning|exists|interval|true|false)$/i
const sqlCommentPattern = /--[^\n]*/
const typePattern =
  /^(?:Array|Boolean|Date|Error|Map|Number|Promise|Record|Set|String|ReactNode|HTMLElement|HTMLButtonElement|Event|unknown|never|void|any|boolean|number|string|object)$/
/*
 * Quoted strings end at the line's end, so a lone apostrophe (in a comment, or prose such as
 * "don't") never colours the lines after it; only template literals and the block forms span lines.
 */
const tokenPattern =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|<!--[\s\S]*?-->|`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|\b[A-Za-z_$][\w$-]*\b|[{}[\]();,.<>:=+*/!?|&-]/g
/** Languages whose line comments start with `#`. */
const hashCommentLanguages = new Set([
  'python',
  'py',
  'bash',
  'sh',
  'shell',
  'zsh',
  'yaml',
  'yml',
  'toml',
  'ruby',
  'rb',
  'r',
  'perl',
  'dockerfile',
  'makefile',
  'ini',
  'env',
])
/** Python's triple-quoted strings, which do span lines. */
const pythonLanguages = new Set(['python', 'py'])
/**
 * A `#` comment starts a line or follows whitespace, so `$#`, `${#list[@]}` and URL fragments stay
 * code.
 */
const hashCommentPattern = /(?<![^\s])#[^\n]*/
const tripleQuotePattern = /"""[\s\S]*?"""|'''[\s\S]*?'''/
const patterns = new Map<string, RegExp>()
/** The token pattern for a language: SQL and `#` comments, and Python's triple quotes, go first. */
function patternFor(language: string): RegExp {
  const cached = patterns.get(language)
  if (cached) return cached
  const extra = [
    language === 'sql' ? sqlCommentPattern.source : null,
    pythonLanguages.has(language) ? tripleQuotePattern.source : null,
    hashCommentLanguages.has(language) ? hashCommentPattern.source : null,
  ].filter((source) => source !== null)
  const pattern = extra.length
    ? new RegExp(`${extra.join('|')}|${tokenPattern.source}`, 'g')
    : tokenPattern
  patterns.set(language, pattern)
  return pattern
}

/* Each role has contrast in both themes; color supports, but never replaces, source text. */
const tokenClasses: Record<TokenKind, string> = {
  comment: 'text-ink-3 italic',
  string: 'text-syntax-string',
  number: 'text-syntax-number',
  keyword: 'text-syntax-keyword',
  type: 'text-syntax-type',
  function: 'text-syntax-function',
  property: 'text-syntax-property',
  tag: 'text-syntax-type',
  punctuation: 'text-ink-2',
}

/* Deleted rows carry a hatched bar, so the change still reads without colour. */
const hatch =
  'repeating-linear-gradient(45deg, var(--red) 0, var(--red) 1.5px, transparent 1.5px, transparent 3px)'
const mono = 'font-code'

function normaliseLanguage(language: string) {
  return language.toLowerCase().replace(/^\./, '')
}

function tokenKind(
  value: string,
  source: string,
  index: number,
  language: string,
): TokenKind | undefined {
  if (language === 'sql') {
    if (value.startsWith('--')) return 'comment'
    if (sqlKeywordPattern.test(value)) return 'keyword'
  }
  if (value.startsWith('#') && hashCommentLanguages.has(language)) return 'comment'
  if (value.startsWith('//') || value.startsWith('/*') || value.startsWith('<!--')) return 'comment'
  if (value.startsWith('"') || value.startsWith("'") || value.startsWith('`')) {
    return language === 'json' && /^\s*:/.test(source.slice(index + value.length))
      ? 'property'
      : 'string'
  }
  if (/^\d/.test(value)) return 'number'
  if (keywordPattern.test(value) || literalPattern.test(value)) return 'keyword'
  if (typePattern.test(value)) return 'type'
  if (/^[{}[\]();,.<>:=+*/!?|&-]$/.test(value)) return 'punctuation'

  const before = source.slice(0, index)
  const after = source.slice(index + value.length)
  if (
    (language === 'tsx' || language === 'jsx' || language === 'html' || language === 'vue') &&
    /<\/?$/.test(before)
  )
    return 'tag'
  if (/^\s*\(/.test(after) && language !== 'json') return 'function'
  if ((language === 'css' || language === 'tsx' || language === 'jsx') && /^\s*[:=]/.test(after))
    return 'property'
  return undefined
}

interface Token extends CodeToken {
  kind?: TokenKind
}

/**
 * The source as coloured runs: each match of the token pattern with its role, and the text between
 * them plain.
 */
function tokenize(code: string, language: string): Token[] {
  // Prose has no keywords, so markdown and plain text render as-is.
  if (language === 'markdown' || language === 'md' || language === 'text' || language === 'txt')
    return [{ text: code }]
  const tokens: Token[] = []
  let cursor = 0
  // SQL `--` and `#` comments would otherwise read as operators and plain text.
  for (const match of code.matchAll(patternFor(language))) {
    const value = match[0]
    const index = match.index ?? 0
    if (cursor < index) tokens.push({ text: code.slice(cursor, index) })
    tokens.push({ text: value, kind: tokenKind(value, code, index, language) })
    cursor = index + value.length
  }
  if (cursor < code.length) tokens.push({ text: code.slice(cursor) })
  return tokens
}

function renderTokens(tokens: readonly Token[]): ReactNode[] {
  return tokens.map((token, index) =>
    token.style ? (
      <span style={token.style} key={index}>
        {token.text}
      </span>
    ) : token.kind ? (
      <span className={tokenClasses[token.kind]} key={index}>
        {token.text}
      </span>
    ) : (
      <Fragment key={index}>{token.text}</Fragment>
    ),
  )
}

/**
 * Tokens from your own highlighter as elements. Shared with DiffViewer, which colours its rows with
 * them.
 */
export function renderCodeTokens(tokens: readonly CodeToken[]): ReactNode[] {
  return renderTokens(tokens)
}

/**
 * The part of a line's tokens between two character offsets, splitting the tokens the range cuts
 * through. DiffViewer uses it to colour the pieces of a word-level change.
 */
export function sliceCodeTokens(
  tokens: readonly CodeToken[],
  from: number,
  to: number,
): CodeToken[] {
  const out: CodeToken[] = []
  let at = 0
  for (const token of tokens) {
    const end = at + token.text.length
    if (end > from && at < to)
      out.push({ ...token, text: token.text.slice(Math.max(0, from - at), to - at) })
    at = end
    if (at >= to) break
  }
  return out
}

/** Source as coloured runs for `language`. Shared with QueryConsole, so both colour code alike. */
export function highlightCode(code: string, language: string): ReactNode[] {
  return renderTokens(tokenize(code, language))
}

/**
 * The coloured runs split into lines. Tokenising the whole source first keeps a block comment or
 * template string coloured across its lines.
 */
function tokenLines(code: string, language: string): Token[][] {
  let line: Token[] = []
  const lines = [line]
  for (const token of tokenize(code, language)) {
    token.text.split('\n').forEach((text, index) => {
      if (index > 0) lines.push((line = []))
      if (text) line.push({ text, kind: token.kind })
    })
  }
  return lines
}

/**
 * The gutter for line numbers up to `last`: 3rem holds three digits at the code size, and each
 * further digit takes about half a rem. Static classes, so Tailwind sees every one.
 */
function gutterColumns(last: number) {
  const digits = String(last).length
  if (digits <= 3) return 'grid-cols-[3rem_minmax(0,1fr)]'
  if (digits === 4) return 'grid-cols-[3.5rem_minmax(0,1fr)]'
  if (digits === 5) return 'grid-cols-[4rem_minmax(0,1fr)]'
  return 'grid-cols-[4.5rem_minmax(0,1fr)]'
}

/**
 * Lines as rows, for line numbers and marked lines: a gutter of numbers and an accent bar and tint
 * on the marked ones.
 */
function SourceRows({
  source,
  language,
  tokens,
  numbers,
  marked,
  wrap,
}: {
  source: string
  language: string
  tokens: CodeToken[][] | null
  numbers: boolean
  marked: Set<number>
  wrap: boolean
}) {
  const lines: Token[][] = tokens ?? tokenLines(source, language)
  const columns = gutterColumns(lines.length)
  return (
    <span className={wrap ? 'block' : 'block w-max min-w-full'}>
      {lines.map((line, index) => {
        const on = marked.has(index + 1)
        return (
          <span
            key={index}
            className={cn(
              'relative grid pr-5',
              numbers ? columns : 'pl-5 max-[420px]:pl-4',
              on && 'bg-accent-tint',
            )}
            data-marked={on || undefined}
          >
            {on ? (
              <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden="true" />
            ) : null}
            {numbers ? (
              <span
                className={cn(
                  'pr-4 text-right whitespace-nowrap select-none',
                  on ? 'text-accent-ink' : 'text-ink-3',
                )}
                aria-hidden="true"
              >
                {index + 1}
              </span>
            ) : null}
            {/* An empty line keeps its height with a zero-width space. */}
            <span>{line.length ? renderTokens(line) : '\u200B'}</span>
          </span>
        )
      })}
    </span>
  )
}

/** The new side of a diff as plain text: context and added rows, in order. */
function diffSource(rows: DiffRow[]) {
  return rows
    .filter((row) => row.type !== 'del')
    .map((row) => row.pieces.map((piece) => piece.text).join(''))
    .join('\n')
}

/**
 * The word-level highlight on a changed piece of a diff row. Shared with DiffViewer so both diffs
 * mark words alike.
 */
export function diffPieceClass(change: 'add' | 'del') {
  return cn(
    '-mx-px rounded-mark [box-decoration-break:clone] px-0.5',
    change === 'add'
      ? 'bg-[color-mix(in_srgb,var(--green)_18%,transparent)]'
      : 'bg-[color-mix(in_srgb,var(--red)_18%,transparent)]',
  )
}

/**
 * A unified diff: one gutter (removals keep the old number, everything else shows the new one), a
 * green or hatched red bar and row tint, and word-level highlights on the pieces that changed.
 */
function DiffRows({ rows, language, wrap }: { rows: DiffRow[]; language: string; wrap: boolean }) {
  const columns = gutterColumns(
    rows.reduce((last, row) => Math.max(last, row.old ?? 0, row.cur ?? 0), 0),
  )
  return (
    <span className={wrap ? 'block' : 'block w-max min-w-full'}>
      {rows.map((row, index) => {
        const add = row.type === 'add',
          del = row.type === 'del'
        return (
          <span
            key={index}
            className={cn(
              'relative grid pr-5',
              columns,
              add && 'bg-green-tint',
              del && 'bg-red-tint',
            )}
          >
            {add || del ? (
              <span
                className="absolute inset-y-0 left-0 w-[3px]"
                style={{ background: add ? 'var(--green)' : hatch }}
                aria-hidden="true"
              />
            ) : null}
            <span
              className={cn(
                'pr-4 text-right whitespace-nowrap select-none',
                add ? 'text-green' : del ? 'text-red' : 'text-ink-3',
              )}
              aria-hidden="true"
            >
              {(del ? row.old : row.cur) ?? ''}
            </span>
            <span>
              {row.pieces.map((piece, at) =>
                piece.change ? (
                  <span key={at} className={diffPieceClass(piece.change)}>
                    {highlightCode(piece.text, language)}
                  </span>
                ) : (
                  <Fragment key={at}>{highlightCode(piece.text, language)}</Fragment>
                ),
              )}
            </span>
          </span>
        )
      })}
    </span>
  )
}

const textEnter = {
  duration: motionTokens.duration.standard,
  ease: [...motionTokens.ease.enter],
} as const
const textExit = {
  duration: motionTokens.duration.instant,
  ease: [...motionTokens.ease.standard],
} as const

/**
 * Text that changes in place: the new words rise in with a soft blur while the old ones leave
 * upward, faster.
 */
function SwapText({ value, reduced }: { value: string; reduced: boolean }) {
  return (
    <AnimatePresence initial={false}>
      <motion.span
        key={value}
        className="block overflow-hidden text-ellipsis"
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
                transition: textExit,
              }
        }
        transition={reduced ? { duration: 0 } : textEnter}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  )
}

/* Changing text stacks old and new words in one cell; reserve spans hold the widest label so the cell never snaps. */
const swap =
  'inline-grid min-w-0 whitespace-nowrap [&>span]:col-start-1 [&>span]:row-start-1 [&>span]:min-w-0'
const swapStack = 'grid min-w-0 [&>span]:col-start-1 [&>span]:row-start-1 [&>span]:min-w-0'

/**
 * A new file name swaps in while its box follows the new width on a spring, then returns to auto so
 * it can still truncate.
 */
function FileName({ name, reduced }: { name: string; reduced: boolean }) {
  const sizer = useRef<HTMLSpanElement>(null)
  const rest = useRef(0)
  const width = useMotionValue<number | 'auto'>('auto')
  useEffect(() => {
    const node = sizer.current
    if (!node) return
    const observer = new ResizeObserver(() => {
      rest.current = node.offsetWidth
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    const moving = width.get(),
      to = sizer.current?.offsetWidth ?? 0
    const from = typeof moving === 'number' ? moving : rest.current
    rest.current = to
    if (reduced || !from || !to || Math.abs(from - to) < 1) {
      width.jump('auto')
      return
    }
    width.jump(from)
    const controls = animate(width, to, {
      ...motionTokens.spring.morph,
      onComplete: () => width.jump('auto'),
    })
    return () => controls.stop()
  }, [name, reduced, width])
  return (
    <motion.span className={cn(swap, 'relative overflow-hidden text-ink')} style={{ width }}>
      <span
        ref={sizer}
        className="pointer-events-none invisible absolute top-0 left-0 whitespace-nowrap"
        aria-hidden="true"
      >
        {name}
      </span>
      <span className={swapStack} aria-hidden="true">
        <SwapText value={name} reduced={reduced} />
      </span>
      <span className="sr-only">{name}</span>
    </motion.span>
  )
}

export function CodeBlock({
  code,
  lines,
  diff,
  filename,
  language = 'tsx',
  maxLines,
  lineNumbers = false,
  wrap = false,
  tokens = null,
  highlightLines,
  labels,
  onCopy,
}: CodeBlockProps) {
  const displayLanguage = normaliseLanguage(language)
  const reduced = useReducedMotion() ?? false
  const preId = useId()
  const source = code ?? (lines ? lines.join('\n') : diff ? diffSource(diff) : '')
  const lineCount = diff ? diff.length : source.split('\n').length
  const collapsible = maxLines != null && maxLines > 0 && lineCount > maxLines
  const [expanded, setExpanded] = useState(false)
  const open = !collapsible || expanded
  const preRef = useRef<HTMLPreElement>(null)
  const measured = useRef<{ full: number; collapsed: number } | null>(null)
  // Before the first measurement the clip height comes from CSS, so the server render is already collapsed.
  const height = useMotionValue<number | string>(open ? 'auto' : 'var(--code-collapsed)')
  const target = useRef({ open, reduced })
  const settleRef = useRef<(instant: boolean) => void>(() => {})
  const added = diff?.filter((row) => row.type === 'add').length ?? 0
  const removed = diff?.filter((row) => row.type === 'del').length ?? 0
  const marked = new Set(
    (highlightLines ?? []).flatMap((entry) =>
      typeof entry === 'number'
        ? [entry]
        : Array.from(
            { length: Math.max(0, entry[1] - entry[0] + 1) },
            (_, index) => entry[0] + index,
          ),
    ),
  )
  const rows = !diff && (lineNumbers || marked.size > 0)

  // The source area follows its content on a spring: expanding, collapsing, and new code all resize smoothly.
  useLayoutEffect(() => {
    const pre = preRef.current
    if (!pre) return
    const settle = (instant: boolean) => {
      const sizes = measured.current
      if (!sizes) return
      const next = target.current.open ? sizes.full : sizes.collapsed
      if (instant || target.current.reduced || typeof height.get() !== 'number') height.jump(next)
      else animate(height, next, motionTokens.spring.smooth)
    }
    const observer = new ResizeObserver(() => {
      const style = getComputedStyle(pre)
      const full = pre.offsetHeight
      const collapsed = maxLines
        ? Math.min(
            full,
            Math.round(
              maxLines * Number.parseFloat(style.lineHeight) +
                Number.parseFloat(style.paddingTop) +
                Number.parseFloat(style.paddingBottom),
            ),
          )
        : full
      const first = !measured.current
      measured.current = { full, collapsed }
      settle(first)
    })
    observer.observe(pre)
    settleRef.current = settle
    return () => observer.disconnect()
  }, [height, maxLines])
  useLayoutEffect(() => {
    target.current = { open, reduced }
    settleRef.current(false)
  }, [open, reduced])
  const expandLabels = [`Show all ${lineCount} lines`, 'Show fewer lines'] as const
  const contentKey = diff
    ? JSON.stringify(diff)
    : `${source}\u0000${lineNumbers}\u0000${[...marked].join()}`

  return (
    <section
      className="w-full max-w-full min-w-0 overflow-hidden rounded-panel border border-line bg-surface"
      aria-label={filename ? `${filename} source code` : `${displayLanguage} source code`}
      style={maxLines ? ({ '--code-lines': maxLines } as CSSProperties) : undefined}
    >
      {/* On narrow screens the copy action collapses to its icon. */}
      <header className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line-soft bg-surface py-2 pr-3 pl-4 max-[420px]:pl-3 max-[420px]:[&_button]:w-control-sm max-[420px]:[&_button]:px-0 max-[420px]:[&_button>span:last-of-type]:hidden">
        {/* Baseline alignment keeps the smaller mono language label on the file name's baseline; the icon centres on its own. */}
        <div className="flex min-w-0 items-baseline gap-2 font-body text-sm leading-body font-medium tracking-body text-ink-2 [&>svg]:flex-none [&>svg]:self-center [&>svg]:text-ink-3">
          <FileCode2 size={16} strokeWidth={1.75} aria-hidden="true" />
          <FileName name={filename ?? 'Source code'} reduced={reduced} />
          <span
            className={cn(
              mono,
              "flex-none text-xs/[inherit] font-normal text-ink-3 before:mr-2 before:text-line-strong before:content-['·']",
            )}
          >
            {displayLanguage}
          </span>
        </div>
        <div className="flex flex-none items-center gap-3">
          {diff ? (
            <span
              className={cn(mono, 'inline-flex items-center gap-2 text-xs tabular-nums')}
              aria-label={`${added} added, ${removed} removed`}
            >
              <span className="text-green" aria-hidden="true">
                +{added}
              </span>
              <span className="text-red" aria-hidden="true">
                −{removed}
              </span>
            </span>
          ) : null}
          <CopyButton
            value={source}
            label={labels?.copy ?? 'Copy code'}
            copiedLabel={labels?.copied}
            onCopied={onCopy ? () => onCopy(source) : undefined}
          />
        </div>
      </header>
      {/* The source area follows its content height on a spring. Before it measures, a collapsed block clips from CSS. */}
      <motion.div
        className="overflow-hidden [--code-collapsed:calc(var(--code-lines,0)*var(--text-sm)*var(--leading-relaxed)+var(--space-5)*2)] max-[420px]:[--code-collapsed:calc(var(--code-lines,0)*var(--text-xs)*var(--leading-relaxed)+var(--space-4)*2)]"
        style={{ height }}
      >
        <pre
          ref={preRef}
          id={preId}
          className={cn(
            'relative m-0 overflow-auto p-5 font-code text-sm/relaxed tab-2 text-ink [font-variant-ligatures:none] max-[420px]:p-4 max-[420px]:text-xs/relaxed',
            wrap ? 'wrap-anywhere whitespace-pre-wrap' : 'whitespace-pre',
            (diff || rows) && 'px-0 max-[420px]:px-0',
          )}
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- long lines scroll sideways, so keyboard users focus the source to scroll it
          tabIndex={0}
          aria-label="Selectable source code"
        >
          <AnimatePresence initial={false} mode="popLayout">
            {/* Block so new source can rise in with a transform; inline code ignores transforms. */}
            <motion.code
              key={contentKey}
              className="block"
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={
                reduced
                  ? { opacity: 0, transition: { duration: 0 } }
                  : { opacity: 0, transition: textExit }
              }
              transition={reduced ? { duration: 0 } : textEnter}
            >
              {diff ? (
                <DiffRows rows={diff} language={displayLanguage} wrap={wrap} />
              ) : rows ? (
                <SourceRows
                  source={source}
                  language={displayLanguage}
                  tokens={tokens}
                  numbers={lineNumbers}
                  marked={marked}
                  wrap={wrap}
                />
              ) : tokens ? (
                tokens.map((line, index) => (
                  <Fragment key={index}>
                    {index > 0 ? '\n' : null}
                    {renderTokens(line)}
                  </Fragment>
                ))
              ) : (
                highlightCode(source, displayLanguage)
              )}
            </motion.code>
          </AnimatePresence>
        </pre>
      </motion.div>
      {collapsible && (
        <button
          type="button"
          className="group/expand flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 border-t border-line-soft bg-surface px-4 text-sm/[inherit] font-medium text-ink-2 transition-[color,background-color] duration-fast ease-standard hover:bg-hover hover:text-ink motion-reduce:transition-none"
          aria-expanded={expanded}
          aria-controls={preId}
          onClick={() => setExpanded((value) => !value)}
        >
          {/* Both labels reserve the cell, so the chevron never moves when the words change. */}
          <span className={swap} aria-hidden="true">
            {expandLabels.map((text) => (
              <span key={text} className="invisible">
                {text}
              </span>
            ))}
            <span className={swapStack}>
              <SwapText value={expandLabels[expanded ? 1 : 0]} reduced={reduced} />
            </span>
          </span>
          <span className="sr-only">{expandLabels[expanded ? 1 : 0]}</span>
          <motion.span
            className="grid flex-none place-items-center text-ink-3 group-hover/expand:text-ink"
            aria-hidden="true"
            initial={false}
            animate={{ rotate: expanded ? 180 : 0 }}
            transition={reduced ? { duration: 0 } : motionTokens.spring.snappy}
          >
            <ChevronDown size={16} strokeWidth={1.75} />
          </motion.span>
        </button>
      )}
    </section>
  )
}
