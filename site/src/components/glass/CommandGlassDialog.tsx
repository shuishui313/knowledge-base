import { useEffect, useRef, useState } from 'react'
import { navigate } from 'astro:transitions/client'
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogFooter,
  GlassDialogTitle,
  GlassDialogTrigger,
} from '@/components/liquid-glass/glass-dialog'
import type { NavTabItem } from './NavGlassTabs'

interface Props {
  items: NavTabItem[]
  baseUrl?: string
}

interface SearchHit {
  url: string
  title: string
  serial?: string
  module?: string
  excerptParts: Array<{ text: string; mark: boolean }>
}

interface FallbackEntry {
  id: string
  title: string
  titleEn: string | null
  module: string
  moduleEn: string
  summary: string
  href: string
}

interface PagefindResult {
  id: string
  data: () => Promise<{
    url: string
    excerpt?: string
    meta?: {
      title?: string
      serial?: string
      module?: string
    }
  }>
}

interface PagefindApi {
  init?: () => Promise<void>
  search: (query: string) => Promise<{ results: PagefindResult[] }>
  debouncedSearch?: (query: string, opts?: Record<string, unknown>, ms?: number) => Promise<{ results: PagefindResult[] } | null>
}

function parseExcerpt(rawHtml: string): Array<{ text: string; mark: boolean }> {
  const parts: Array<{ text: string; mark: boolean }> = []
  const cleaned = rawHtml
    .replace(/<(?!\/?mark\b)[^>]+>/gi, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")

  const re = /<mark>([\s\S]*?)<\/mark>/gi
  let lastIndex = 0
  for (const match of cleaned.matchAll(re)) {
    const idx = match.index ?? 0
    if (idx > lastIndex) {
      parts.push({ text: cleaned.slice(lastIndex, idx), mark: false })
    }
    if (match[1]) {
      parts.push({ text: match[1], mark: true })
    }
    lastIndex = idx + match[0].length
  }
  if (lastIndex < cleaned.length) {
    parts.push({ text: cleaned.slice(lastIndex), mark: false })
  }
  return parts
}

function normalizeUrl(rawUrl: string, base: string): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl
  if (rawUrl.startsWith(base)) return rawUrl
  const cleanBase = base.endsWith('/') ? base : `${base}/`
  const cleanRel = rawUrl.replace(/^\/+/, '')
  return `${cleanBase}${cleanRel}`
}

export default function CommandGlassDialog({ items, baseUrl = '/knowledge-base/' }: Props) {
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState<'zh' | 'en'>('zh')
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [loading, setLoading] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)

  const inputRef = useRef<HTMLInputElement | null>(null)
  const pagefindRef = useRef<PagefindApi | null | 'unavailable'>(null)
  const fallbackRef = useRef<FallbackEntry[] | null>(null)
  const seqRef = useRef(0)

  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`

  useEffect(() => {
    const syncLang = () => {
      setLang(document.documentElement.dataset.uiLang === 'en' ? 'en' : 'zh')
    }
    syncLang()
    window.addEventListener('kb:langchange', syncLang)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('kb:langchange', syncLang)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  useEffect(() => {
    if (!open) {
      setQuery('')
      setHits([])
      setActiveIdx(0)
      return
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 40)
    return () => window.clearTimeout(timer)
  }, [open])

  const loadPagefind = async (): Promise<PagefindApi | null> => {
    if (pagefindRef.current === 'unavailable') return null
    if (pagefindRef.current) return pagefindRef.current
    try {
      const pfUrl = `${normalizedBase}pagefind/pagefind.js`
      const mod = (await import(/* @vite-ignore */ pfUrl)) as PagefindApi
      if (typeof mod.init === 'function') await mod.init()
      pagefindRef.current = mod
      return mod
    } catch {
      pagefindRef.current = 'unavailable'
      return null
    }
  }

  const loadFallbackIndex = async (): Promise<FallbackEntry[]> => {
    if (fallbackRef.current) return fallbackRef.current
    try {
      const res = await fetch(`${normalizedBase}search-index.json`)
      if (!res.ok) return []
      const data = (await res.json()) as FallbackEntry[]
      fallbackRef.current = Array.isArray(data) ? data : []
      return fallbackRef.current
    } catch {
      return []
    }
  }

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setHits([])
      setLoading(false)
      setActiveIdx(0)
      return
    }

    const requestId = ++seqRef.current
    setLoading(true)

    const run = async () => {
      const pf = await loadPagefind()
      if (requestId !== seqRef.current) return

      if (pf) {
        const result = pf.debouncedSearch
          ? await pf.debouncedSearch(trimmed, {}, 140)
          : await pf.search(trimmed)
        if (!result || requestId !== seqRef.current) return

        const top = await Promise.all(result.results.slice(0, 8).map((r) => r.data()))
        if (requestId !== seqRef.current) return

        setHits(
          top.map((item) => ({
            url: normalizeUrl(item.url, normalizedBase),
            title: item.meta?.title || item.url,
            serial: item.meta?.serial,
            module: item.meta?.module,
            excerptParts: item.excerpt ? parseExcerpt(item.excerpt) : [],
          })),
        )
        setActiveIdx(0)
        setLoading(false)
        return
      }

      // Dev-mode fallback before `pagefind --site dist` has been built
      const index = await loadFallbackIndex()
      if (requestId !== seqRef.current) return
      const terms = trimmed.toLowerCase().split(/\s+/).filter(Boolean)
      const matched = index
        .filter((entry) => {
          const hay = `${entry.id} ${entry.title} ${entry.titleEn ?? ''} ${entry.module} ${entry.summary}`.toLowerCase()
          return terms.every((t) => hay.includes(t))
        })
        .slice(0, 8)
        .map((entry) => ({
          url: entry.href,
          title: lang === 'en' && entry.titleEn ? entry.titleEn : entry.title,
          serial: entry.id,
          module: lang === 'en' ? entry.moduleEn : entry.module,
          excerptParts: [{ text: entry.summary, mark: false }],
        }))

      setHits(matched)
      setActiveIdx(0)
      setLoading(false)
    }

    const timer = window.setTimeout(() => {
      void run()
    }, 90)
    return () => window.clearTimeout(timer)
  }, [query, lang, normalizedBase])

  const hasQuery = query.trim().length > 0
  const navigableUrls = hasQuery ? hits.map((h) => h.url) : items.map((i) => i.href)

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown') {
      if (!navigableUrls.length) return
      event.preventDefault()
      setActiveIdx((prev) => (prev + 1) % navigableUrls.length)
    } else if (event.key === 'ArrowUp') {
      if (!navigableUrls.length) return
      event.preventDefault()
      setActiveIdx((prev) => (prev - 1 + navigableUrls.length) % navigableUrls.length)
    } else if (event.key === 'Enter') {
      const targetUrl = navigableUrls[activeIdx]
      if (targetUrl) {
        event.preventDefault()
        setOpen(false)
        void navigate(targetUrl)
      }
    }
  }

  return (
    <GlassDialog open={open} onOpenChange={setOpen}>
      <GlassDialogTrigger asChild>
        <button
          type="button"
          className="kb-tool-btn"
          data-cmd-open
          aria-label={lang === 'en' ? 'Search' : '搜索'}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <kbd className="text-[0.75rem] leading-none">⌘K</kbd>
        </button>
      </GlassDialogTrigger>

      <GlassDialogContent className="w-[min(36rem,92vw)]">
        <GlassDialogTitle>{lang === 'en' ? 'Search' : '站内检索'}</GlassDialogTitle>

        <div className="kb-cmd-input-wrap">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
            className="text-[var(--ink-muted)] shrink-0"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={lang === 'en' ? 'Search lessons, terms, algorithms, prompts' : '搜索课节、术语、算法或 Prompt'}
            aria-label={lang === 'en' ? 'Search knowledge base' : '搜索知识库'}
            className="kb-cmd-input"
            autoComplete="off"
            spellCheck={false}
            data-cmd-input
          />
        </div>

        <nav
          aria-label={hasQuery ? (lang === 'en' ? 'Search results' : '搜索结果') : lang === 'en' ? 'Modules' : '模块直达'}
          className="min-h-0 max-h-[52vh] overflow-y-auto"
          data-cmd-results
        >
          {!hasQuery ? (
            <ul className="space-y-1">
              {items.map((item, idx) => (
                <li key={item.id}>
                  <a
                    href={item.href}
                    onClick={() => setOpen(false)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={`flex items-center justify-between gap-4 px-3 py-2.5 rounded-[var(--radius-sm)] text-sm font-medium transition-colors duration-150 ${
                      idx === activeIdx
                        ? 'bg-[var(--surface-mercury)] text-[var(--accent)]'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span>{lang === 'en' ? item.labelEn : item.label}</span>
                    <span className="font-mono text-xs text-[var(--ink-muted)] truncate">{item.href}</span>
                  </a>
                </li>
              ))}
            </ul>
          ) : loading ? (
            <p className="px-3 py-6 text-sm text-[var(--ink-muted)]">
              {lang === 'en' ? 'Searching…' : '检索中…'}
            </p>
          ) : hits.length === 0 ? (
            <p className="px-3 py-6 text-sm text-[var(--ink-muted)]">
              {lang === 'en' ? 'No matching entries' : '没有找到匹配内容'}
            </p>
          ) : (
            <ul className="space-y-1.5">
              {hits.map((hit, idx) => (
                <li key={`${hit.url}-${idx}`}>
                  <a
                    href={hit.url}
                    onClick={() => setOpen(false)}
                    onMouseEnter={() => setActiveIdx(idx)}
                    className={`block px-3 py-2.5 rounded-[var(--radius-sm)] transition-colors duration-150 ${
                      idx === activeIdx
                        ? 'bg-[var(--surface-mercury)]'
                        : 'hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-sm font-medium text-[var(--ink-primary)] truncate">
                        {hit.serial && (
                          <span className="font-mono text-xs text-[var(--accent)] tabular-nums mr-2">
                            {hit.serial}
                          </span>
                        )}
                        {hit.title}
                      </span>
                      {hit.module && (
                        <span className="text-xs text-[var(--ink-muted)] shrink-0">{hit.module}</span>
                      )}
                    </div>
                    {hit.excerptParts.length > 0 && (
                      <p className="mt-1 text-xs text-[var(--ink-secondary)] line-clamp-2 leading-relaxed">
                        {hit.excerptParts.map((part, pIdx) =>
                          part.mark ? (
                            <mark key={pIdx} className="kb-cmd-mark">
                              {part.text}
                            </mark>
                          ) : (
                            <span key={pIdx}>{part.text}</span>
                          ),
                        )}
                      </p>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </nav>

        <GlassDialogFooter>
          <GlassDialogClose>{lang === 'en' ? 'Close' : '关闭'}</GlassDialogClose>
        </GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
