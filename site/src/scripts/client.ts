import { navigate } from 'astro:transitions/client'

const NOTES_KEY = 'qxk:v1:notes'
const LAST_READ_KEY = 'kb:v2:last-read'
const SCHEME_KEY = 'color-scheme'
const LANG_KEY = 'kb:v2:lang'

type NoteMap = Record<string, string>

interface CatalogItem {
  serial: string
  title: string
  track: string
  trackName: string
  href: string
}

interface LastReadRecord {
  id: string
  title: string
  href: string
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function getSystemScheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function syncDarkClass(override: string | null) {
  const effective = override === 'light' || override === 'dark' ? override : getSystemScheme()
  document.documentElement.classList.toggle('dark', effective === 'dark')
}

function applySchemeMeta(value: string | null) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (meta) {
    meta.content = value === 'light' || value === 'dark' ? value : 'light dark'
  }
  syncDarkClass(value)
}

/** Two-state system-aware toggle per Modern Web Guidance (dark-mode-toggle) */
function wireThemeToggle(signal: AbortSignal) {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')
  const media = window.matchMedia('(prefers-color-scheme: dark)')

  const readStored = (): string | null => {
    try {
      return localStorage.getItem(SCHEME_KEY)
    } catch {
      return null
    }
  }

  syncDarkClass(readStored())
  media.addEventListener(
    'change',
    () => {
      if (!readStored()) syncDarkClass(null)
    },
    { signal },
  )

  const toggle = () => {
    const stored = readStored()
    const system = getSystemScheme()
    const rendered = stored === 'light' || stored === 'dark' ? stored : system
    const target = rendered === 'dark' ? 'light' : 'dark'

    if (target === system) {
      try {
        localStorage.removeItem(SCHEME_KEY)
      } catch {}
      applySchemeMeta(null)
    } else {
      try {
        localStorage.setItem(SCHEME_KEY, target)
      } catch {}
      applySchemeMeta(target)
    }
  }

  for (const btn of buttons) {
    btn.addEventListener('click', toggle, { signal })
  }

  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === SCHEME_KEY) applySchemeMeta(event.newValue)
    },
    { signal },
  )
}

function readLang(): 'zh' | 'en' {
  try {
    return localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}

function applyLang(lang: 'zh' | 'en') {
  document.documentElement.dataset.uiLang = lang
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hans'
  for (const el of document.querySelectorAll<HTMLElement>('[data-zh][data-en]')) {
    const next = lang === 'en' ? el.dataset.en : el.dataset.zh
    if (next) el.textContent = next
  }
  for (const label of document.querySelectorAll<HTMLElement>('[data-lang-label]')) {
    label.textContent = lang === 'en' ? '中文' : 'EN'
  }
  hydrateReadingMemoryCta(lang)
  window.dispatchEvent(new CustomEvent('kb:langchange', { detail: { lang } }))
}

function wireLangToggle() {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-lang-toggle]')
  const initial = readLang()
  if (initial === 'en') applyLang('en')
  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      const next = readLang() === 'en' ? 'zh' : 'en'
      try {
        localStorage.setItem(LANG_KEY, next)
      } catch {}
      applyLang(next)
    })
  }
}

/** Morphing Floating Island Navbar + circular reading progress ring fallback */
function wireMorphNav(signal: AbortSignal) {
  const header = document.querySelector<HTMLElement>('[data-morph-nav]')
  if (!header) return

  const ringArc = header.querySelector<SVGCircleElement>('[data-nav-ring-arc]')
  const hasNativeScrollTimeline =
    !prefersReducedMotion() && CSS.supports('(animation-timeline: scroll()) and (animation-range: 0% 100%)')
  const circumference = 2 * Math.PI * 9 // r=9 -> ~56.55

  let ticking = false
  const update = () => {
    ticking = false
    const y = window.scrollY
    header.classList.toggle('is-floating', y > 48)

    if (ringArc && !hasNativeScrollTimeline) {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const ratio = Math.min(1, Math.max(0, y / maxScroll))
      ringArc.style.setProperty('--ring-offset', String((circumference * (1 - ratio)).toFixed(2)))
    }
  }

  update()
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    },
    { passive: true, signal },
  )
}

function hydrateReadingMemoryCta(lang: 'zh' | 'en' = readLang()) {
  const ctas = document.querySelectorAll<HTMLAnchorElement>('[data-continue-cta]')
  if (!ctas.length) return

  let record: LastReadRecord | null = null
  try {
    const raw = localStorage.getItem(LAST_READ_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LastReadRecord
      if (parsed?.href && parsed?.id) record = parsed
    }
  } catch {}

  for (const cta of ctas) {
    // React HeroGlassCta manages its own label state; only update static Astro CTAs (e.g. Next Strip)
    if (cta.hasAttribute('data-glass-host')) continue
    const targetSpan = cta.querySelector<HTMLElement>('[data-cta-label]') ?? cta
    if (record) {
      cta.href = record.href
      const shortTitle = record.title ? ` ${record.title}` : ''
      targetSpan.textContent =
        lang === 'en' ? `Continue: ${record.id}${shortTitle}` : `继续阅读：${record.id}${shortTitle}`
    } else {
      const fallback = lang === 'en' ? cta.dataset.defaultEn : cta.dataset.defaultZh
      if (fallback) targetSpan.textContent = fallback
    }
  }
}

function wireReadingMemory() {
  const article = document.querySelector<HTMLElement>('[data-lesson-record]')
  if (article) {
    const id = article.dataset.lessonId || ''
    const title = article.dataset.lessonTitle || ''
    const href = article.dataset.lessonHref || window.location.pathname
    if (id && href) {
      try {
        localStorage.setItem(LAST_READ_KEY, JSON.stringify({ id, title, href }))
      } catch {}
    }
  }
  hydrateReadingMemoryCta()
}

/** Cursor-tracking 1px prism refraction border + Notes card dual-plane parallax */
function wireLivingCards() {
  if (prefersReducedMotion()) return
  const cards = document.querySelectorAll<HTMLElement>('[data-prism-card]')
  for (const card of cards) {
    let raf = 0
    let lastX = 0
    let lastY = 0
    const isParallax = card.hasAttribute('data-parallax-card')
    const backLayer = isParallax ? card.querySelector<HTMLElement>('[data-parallax-back]') : null
    const frontLayer = isParallax ? card.querySelector<HTMLElement>('[data-parallax-front]') : null

    const apply = () => {
      raf = 0
      const rect = card.getBoundingClientRect()
      const x = lastX - rect.left
      const y = lastY - rect.top
      card.style.setProperty('--mx', `${x.toFixed(1)}px`)
      card.style.setProperty('--my', `${y.toFixed(1)}px`)

      if (backLayer && frontLayer && rect.width && rect.height) {
        const nx = (x / rect.width - 0.5) * 2
        const ny = (y / rect.height - 0.5) * 2
        backLayer.style.transform = `translate3d(${(-nx * 3.5).toFixed(1)}px, ${(-ny * 2.5).toFixed(1)}px, 0)`
        frontLayer.style.transform = `translate3d(${(nx * 4).toFixed(1)}px, ${(ny * 3).toFixed(1)}px, 0)`
      }
    }

    card.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return
      lastX = event.clientX
      lastY = event.clientY
      if (!raf) raf = requestAnimationFrame(apply)
    })

    card.addEventListener('pointerleave', () => {
      if (backLayer) backLayer.style.transform = ''
      if (frontLayer) frontLayer.style.transform = ''
    })
  }
}

/** Continuous mercury row tracker for Recent Updates */
function wireRecentMercury() {
  const list = document.querySelector<HTMLElement>('[data-recent-list]')
  const mercury = list?.querySelector<HTMLElement>('[data-recent-mercury]')
  if (!list || !mercury) return

  const rows = [...list.querySelectorAll<HTMLElement>('[data-recent-row]')]
  if (!rows.length) return

  const trackRow = (row: HTMLElement) => {
    const listRect = list.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()
    const y = rowRect.top - listRect.top
    mercury.style.height = `${rowRect.height}px`
    mercury.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`
    mercury.classList.add('is-active')
  }

  for (const row of rows) {
    row.addEventListener('pointerenter', () => trackRow(row))
    row.addEventListener('focus', () => trackRow(row))
  }

  list.addEventListener('pointerleave', () => {
    mercury.classList.remove('is-active')
  })
  list.addEventListener('focusout', (event) => {
    if (!list.contains(event.relatedTarget as Node | null)) {
      mercury.classList.remove('is-active')
    }
  })
}

function readNotes(): NoteMap {
  try {
    const raw = localStorage.getItem(NOTES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as NoteMap
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeNotes(notes: NoteMap) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
}

function catalog(): CatalogItem[] {
  const node = document.querySelector('#qxk-catalog')
  if (!node?.textContent) return []
  try {
    const parsed = JSON.parse(node.textContent) as CatalogItem[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function markdownFor(items: CatalogItem[], notes: NoteMap): string {
  const lines = ['# Knowledge Base', '']
  for (const track of ['fde', 'ai', 'algorithms']) {
    const group = items.filter((item) => item.track === track && notes[item.serial]?.trim())
    if (!group.length) continue
    lines.push(`## ${group[0]?.trackName || track}`, '')
    for (const item of group) {
      lines.push(`### ${item.serial} ${item.title}`, '', notes[item.serial] || '', '')
    }
  }
  return lines.join('\n')
}

function wireReflect() {
  const panel = document.querySelector<HTMLElement>('[data-reflect]')
  if (!panel) return
  const serial = panel.dataset.reflect || ''
  const field = panel.querySelector('textarea')
  if (!serial || !field) return
  field.value = readNotes()[serial] || ''
  panel.hidden = false
  const saveButton = panel.querySelector<HTMLButtonElement>('[data-save]')
  const status = panel.querySelector<HTMLElement>('[data-saved]')
  const notesLink = panel.querySelector<HTMLElement>('[data-notes-link]')
  let timer = 0
  let fade = 0

  const save = () => {
    const notes = readNotes()
    const text = field.value
    if (text.trim()) notes[serial] = text
    else delete notes[serial]
    writeNotes(notes)
  }

  const confirmSaved = () => {
    if (notesLink) notesLink.hidden = false
    if (!status) return
    status.hidden = false
    window.clearTimeout(fade)
    fade = window.setTimeout(() => {
      status.hidden = true
    }, 1800)
  }

  field.addEventListener('input', () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(save, 300)
  })
  field.addEventListener('blur', save)
  saveButton?.addEventListener('click', () => {
    window.clearTimeout(timer)
    save()
    confirmSaved()
  })
}

function wireLocalReflections() {
  const root = document.querySelector<HTMLElement>('[data-notes-root]')
  if (!root) return
  const notes = readNotes()
  const items = catalog()
  const saved = items.filter((item) => notes[item.serial]?.trim())
  const empty = document.querySelector<HTMLElement>('[data-notes-empty]')
  const exportButton = document.querySelector<HTMLButtonElement>('[data-export]')
  if (!saved.length) return
  if (empty) empty.hidden = true

  for (const track of ['fde', 'ai', 'algorithms']) {
    const group = saved.filter((item) => item.track === track)
    if (!group.length) continue
    const section = document.createElement('section')
    section.className = 'notes-reflection-group'
    const heading = document.createElement('h3')
    heading.className = 'notes-reflection-heading'
    heading.textContent = group[0]?.trackName || track
    section.append(heading)

    const grid = document.createElement('div')
    grid.className = 'notes-reflection-grid'

    for (const item of group) {
      const card = document.createElement('article')
      card.className = 'notes-reflection-card'
      const title = document.createElement('a')
      title.href = item.href
      title.className = 'notes-reflection-title'
      const serial = document.createElement('span')
      serial.className = 'font-mono text-xs text-[var(--accent)] tabular-nums shrink-0'
      serial.textContent = item.serial
      const name = document.createElement('span')
      name.textContent = item.title
      title.append(serial, name)
      const body = document.createElement('p')
      body.className = 'notes-reflection-body'
      body.textContent = notes[item.serial] || ''
      card.append(title, body)
      grid.append(card)
    }
    section.append(grid)
    root.append(section)
  }

  if (exportButton) {
    exportButton.hidden = false
    exportButton.addEventListener('click', () => {
      const blob = new Blob([markdownFor(items, readNotes())], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'knowledge-base-notes.md'
      link.click()
      URL.revokeObjectURL(url)
    })
  }
}

interface TrackPreviewEntry {
  serial: string
  title: string
  titleEn: string | null
  href: string
  summary: string
  meta: string[]
  sections: Array<{ id: string; title: string }>
  related: Array<{ serial: string; title: string; href: string }>
  youtubeCount: number
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
  return Boolean(target.closest('[contenteditable="true"], dialog[open]'))
}

/** Track directory pages (/fde/, /ai/, /algorithms/): instant filter + mercury tracker + sticky preview + J/K/Enter */
function wireTrackWorkspace(signal: AbortSignal) {
  const root = document.querySelector<HTMLElement>('[data-track-workspace]')
  const dataNode = document.querySelector<HTMLScriptElement>('#kb-track-preview-data')
  if (!root || !dataNode?.textContent) return

  let previewMap: Record<string, TrackPreviewEntry> = {}
  try {
    previewMap = JSON.parse(dataNode.textContent) as Record<string, TrackPreviewEntry>
  } catch {
    return
  }

  const listWrap = root.querySelector<HTMLElement>('[data-track-list]')
  const mercury = root.querySelector<HTMLElement>('[data-track-mercury]')
  const rows = [...root.querySelectorAll<HTMLElement>('[data-lesson-row]')]
  const searchInput = root.querySelector<HTMLInputElement>('[data-track-search]')
  const filterButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-track-filter]')]
  const countNode = root.querySelector<HTMLElement>('[data-track-count]')
  const emptyNode = root.querySelector<HTMLElement>('[data-track-empty]')
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-track-reset]')

  const previewPanel = root.querySelector<HTMLElement>('[data-track-preview]')
  const pSerial = previewPanel?.querySelector<HTMLElement>('[data-preview-serial]')
  const pMeta = previewPanel?.querySelector<HTMLElement>('[data-preview-meta]')
  const pTitle = previewPanel?.querySelector<HTMLElement>('[data-preview-title]')
  const pTitleEn = previewPanel?.querySelector<HTMLElement>('[data-preview-title-en]')
  const pSummary = previewPanel?.querySelector<HTMLElement>('[data-preview-summary]')
  const pSectionsWrap = previewPanel?.querySelector<HTMLElement>('[data-preview-sections-wrap]')
  const pSections = previewPanel?.querySelector<HTMLElement>('[data-preview-sections]')
  const pRelatedWrap = previewPanel?.querySelector<HTMLElement>('[data-preview-related-wrap]')
  const pRelated = previewPanel?.querySelector<HTMLElement>('[data-preview-related]')
  const pVideoWrap = previewPanel?.querySelector<HTMLElement>('[data-preview-video-wrap]')
  const pVideoCount = previewPanel?.querySelector<HTMLElement>('[data-preview-video-count]')
  const pLink = previewPanel?.querySelector<HTMLAnchorElement>('[data-preview-link]')

  let activeTag = 'all'
  let activeSerial = rows[0]?.dataset.serial ?? ''

  const visibleRows = () => rows.filter((row) => !row.hidden)

  const syncMercury = (row: HTMLElement | null) => {
    if (!mercury || !listWrap) return
    if (!row || row.hidden) {
      mercury.classList.remove('is-active')
      return
    }
    const wrapRect = listWrap.getBoundingClientRect()
    const rowRect = row.getBoundingClientRect()
    const y = rowRect.top - wrapRect.top
    mercury.style.height = `${rowRect.height}px`
    mercury.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`
    mercury.classList.add('is-active')
  }

  const renderPreview = (serial: string) => {
    const entry = previewMap[serial]
    if (!entry || !previewPanel) return

    if (pSerial) pSerial.textContent = entry.serial
    if (pMeta) {
      pMeta.textContent = entry.meta.join(' · ')
      pMeta.hidden = entry.meta.length === 0
    }
    if (pTitle) pTitle.textContent = entry.title
    if (pTitleEn) {
      pTitleEn.textContent = entry.titleEn ?? ''
      pTitleEn.hidden = !entry.titleEn
    }
    if (pSummary) pSummary.textContent = entry.summary

    if (pSections && pSectionsWrap) {
      pSections.replaceChildren()
      for (const sec of entry.sections) {
        const li = document.createElement('li')
        const a = document.createElement('a')
        a.href = `${entry.href}#${sec.id}`
        a.className = 'track-preview-outline-link'
        a.textContent = sec.title
        li.append(a)
        pSections.append(li)
      }
      pSectionsWrap.hidden = entry.sections.length === 0
    }

    if (pRelated && pRelatedWrap) {
      pRelated.replaceChildren()
      for (const rel of entry.related) {
        const li = document.createElement('li')
        const a = document.createElement('a')
        a.href = rel.href
        a.className = 'track-preview-related-link'
        const code = document.createElement('span')
        code.className = 'font-mono text-xs text-[var(--accent)] tabular-nums shrink-0'
        code.textContent = rel.serial
        const label = document.createElement('span')
        label.className = 'truncate'
        label.textContent = rel.title
        a.append(code, label)
        li.append(a)
        pRelated.append(li)
      }
      pRelatedWrap.hidden = entry.related.length === 0
    }

    if (pVideoWrap && pVideoCount) {
      pVideoWrap.hidden = entry.youtubeCount === 0
      pVideoCount.textContent = `延伸观看 · ${entry.youtubeCount} 条视频`
    }

    if (pLink) pLink.href = entry.href
  }

  const setActiveRow = (row: HTMLElement | null, opts?: { scroll?: boolean }) => {
    for (const r of rows) {
      r.dataset.active = r === row ? 'true' : 'false'
    }
    if (!row) {
      activeSerial = ''
      syncMercury(null)
      return
    }
    const nextSerial = row.dataset.serial ?? ''
    if (nextSerial && nextSerial !== activeSerial) {
      activeSerial = nextSerial
      renderPreview(nextSerial)
    }
    syncMercury(row)
    if (opts?.scroll) {
      row.scrollIntoView({
        block: 'nearest',
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      })
    }
  }

  const applyFilter = () => {
    const query = (searchInput?.value ?? '').trim().toLowerCase()
    const terms = query ? query.split(/\s+/).filter(Boolean) : []
    let visibleCount = 0

    for (const row of rows) {
      const tagMatch = activeTag === 'all' || row.dataset.filterTag === activeTag
      const haystack = row.dataset.search ?? ''
      const queryMatch = terms.length === 0 || terms.every((t) => haystack.includes(t))
      const show = tagMatch && queryMatch
      row.hidden = !show
      if (show) visibleCount++
    }

    if (countNode) countNode.textContent = `${visibleCount} / ${rows.length}`
    if (emptyNode) emptyNode.hidden = visibleCount > 0

    const visible = visibleRows()
    const currentStillVisible = visible.find((r) => r.dataset.serial === activeSerial) ?? null
    setActiveRow(currentStillVisible ?? visible[0] ?? null)
  }

  for (const btn of filterButtons) {
    btn.addEventListener('click', () => {
      activeTag = btn.dataset.trackFilter ?? 'all'
      for (const b of filterButtons) {
        const isCurrent = b === btn
        b.classList.toggle('is-active', isCurrent)
        b.setAttribute('aria-selected', String(isCurrent))
      }
      applyFilter()
    })
  }

  searchInput?.addEventListener('input', applyFilter)

  resetBtn?.addEventListener('click', () => {
    if (searchInput) searchInput.value = ''
    activeTag = 'all'
    for (const b of filterButtons) {
      const isAll = b.dataset.trackFilter === 'all'
      b.classList.toggle('is-active', isAll)
      b.setAttribute('aria-selected', String(isAll))
    }
    applyFilter()
    searchInput?.focus()
  })

  for (const row of rows) {
    row.addEventListener('pointerenter', () => setActiveRow(row))
    row.addEventListener('focusin', () => setActiveRow(row))
  }

  listWrap?.addEventListener('pointerleave', () => {
    const activeRow = visibleRows().find((r) => r.dataset.serial === activeSerial) ?? null
    syncMercury(activeRow)
  })

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.keyCode === 229) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return

      const key = event.key
      if (key === 'j' || key === 'J' || key === 'k' || key === 'K') {
        const visible = visibleRows()
        if (!visible.length) return
        event.preventDefault()
        const idx = visible.findIndex((r) => r.dataset.serial === activeSerial)
        const delta = key === 'j' || key === 'J' ? 1 : -1
        const nextIdx = idx < 0 ? 0 : Math.min(visible.length - 1, Math.max(0, idx + delta))
        const nextRow = visible[nextIdx] ?? null
        setActiveRow(nextRow, { scroll: true })
      } else if (key === 'Enter') {
        const activeEl = document.activeElement
        if (activeEl instanceof HTMLAnchorElement || activeEl instanceof HTMLButtonElement) return
        const currentRow = visibleRows().find((r) => r.dataset.serial === activeSerial)
        const href = currentRow?.dataset.href
        if (href) {
          event.preventDefault()
          void navigate(href)
        }
      }
    },
    { signal },
  )

  window.addEventListener(
    'resize',
    () => {
      const activeRow = visibleRows().find((r) => r.dataset.serial === activeSerial) ?? null
      syncMercury(activeRow)
    },
    { passive: true, signal },
  )

  requestAnimationFrame(() => {
    const first = visibleRows()[0] ?? null
    if (first) syncMercury(first)
  })
}

function wireNotesFilter(signal: AbortSignal) {
  const panels = document.querySelectorAll<HTMLElement>('[data-note-group]')
  if (!panels.length) return

  const setFilter = (target: string) => {
    for (const panel of panels) {
      const kind = panel.dataset.noteGroup || ''
      panel.hidden = target !== 'all' && kind !== target
    }
  }

  window.addEventListener(
    'kb:notesfilter',
    (event) => {
      const detail = (event as CustomEvent<{ filter?: string }>).detail
      setFilter(detail?.filter || 'all')
    },
    { signal },
  )

  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-note-filter]')
  for (const btn of buttons) {
    btn.addEventListener('click', () => setFilter(btn.dataset.noteFilter || 'all'), { signal })
  }
}

/** YouTube Lite Embed (in-place dynamic iframe + draggable bottom-right PiP + strict teardown) */
function wireYoutubeLite(signal: AbortSignal) {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-yt-card]')]
  if (!cards.length) return

  const pipShell = document.querySelector<HTMLElement>('[data-yt-pip-shell]')
  const pipHandle = pipShell?.querySelector<HTMLElement>('[data-yt-pip-handle]')
  const pipTitle = pipShell?.querySelector<HTMLElement>('[data-yt-pip-title]')
  const pipStage = pipShell?.querySelector<HTMLElement>('[data-yt-pip-stage]')
  const pipReturnBtn = pipShell?.querySelector<HTMLButtonElement>('[data-yt-pip-return]')
  const pipCloseBtn = pipShell?.querySelector<HTMLButtonElement>('[data-yt-pip-close]')

  interface ActivePlayback {
    card: HTMLElement
    videoId: string
    title: string
    iframe: HTMLIFrameElement
    mode: 'inline' | 'pip'
  }

  let active: ActivePlayback | null = null
  let pipOffsetX = 0
  let pipOffsetY = 0

  const buildIframe = (videoId: string, title: string): HTMLIFrameElement => {
    const iframe = document.createElement('iframe')
    iframe.className = 'yt-embed-iframe'
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0&modestbranding=1`
    iframe.title = title
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
    iframe.allowFullscreen = true
    iframe.referrerPolicy = 'strict-origin-when-cross-origin'
    return iframe
  }

  const teardownActive = () => {
    if (!active) return
    active.iframe.src = 'about:blank'
    active.iframe.remove()
    active.card.classList.remove('is-playing', 'is-pip')
    const controls = active.card.querySelector<HTMLElement>('[data-yt-controls]')
    if (controls) controls.hidden = true
    if (pipStage) pipStage.replaceChildren()
    if (pipShell) {
      pipShell.hidden = true
      pipShell.style.transform = ''
    }
    pipOffsetX = 0
    pipOffsetY = 0
    active = null
  }

  const startInline = (card: HTMLElement) => {
    const videoId = card.dataset.ytId || ''
    const title = card.dataset.ytTitle || 'YouTube'
    const stage = card.querySelector<HTMLElement>('[data-yt-stage]')
    const controls = card.querySelector<HTMLElement>('[data-yt-controls]')
    if (!videoId || !stage) return

    teardownActive()
    const iframe = buildIframe(videoId, title)
    stage.append(iframe)
    card.classList.add('is-playing')
    if (controls) controls.hidden = false
    active = { card, videoId, title, iframe, mode: 'inline' }
  }

  const moveToPip = () => {
    if (!active || !pipShell || !pipStage) return
    const { card, videoId, title } = active
    active.iframe.src = 'about:blank'
    active.iframe.remove()
    card.classList.remove('is-playing')
    card.classList.add('is-pip')
    const controls = card.querySelector<HTMLElement>('[data-yt-controls]')
    if (controls) controls.hidden = true

    const pipIframe = buildIframe(videoId, title)
    pipStage.replaceChildren(pipIframe)
    if (pipTitle) pipTitle.textContent = title
    pipOffsetX = 0
    pipOffsetY = 0
    pipShell.style.transform = 'translate3d(0, 0, 0)'
    pipShell.hidden = false
    active = { card, videoId, title, iframe: pipIframe, mode: 'pip' }
  }

  const returnFromPip = () => {
    if (!active) return
    const targetCard = active.card
    startInline(targetCard)
    targetCard.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  for (const card of cards) {
    card.querySelector<HTMLButtonElement>('[data-yt-play]')?.addEventListener('click', () => startInline(card))
    card.querySelector<HTMLButtonElement>('[data-yt-pip]')?.addEventListener('click', moveToPip)
    card.querySelector<HTMLButtonElement>('[data-yt-close]')?.addEventListener('click', teardownActive)
  }

  pipReturnBtn?.addEventListener('click', returnFromPip)
  pipCloseBtn?.addEventListener('click', teardownActive)

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape' && active?.mode === 'pip' && !document.querySelector('dialog[open]')) {
        teardownActive()
      }
    },
    { signal },
  )
  signal.addEventListener('abort', teardownActive, { once: true })

  // 60fps pointer-capture dragging on PiP shell clamped strictly inside viewport
  if (pipShell && pipHandle) {
    let dragging = false
    let startPointerX = 0
    let startPointerY = 0
    let startOffsetX = 0
    let startOffsetY = 0
    let baseRight = 0
    let baseBottom = 0
    let shellWidth = 0
    let shellHeight = 0

    pipHandle.addEventListener('pointerdown', (event) => {
      if ((event.target as HTMLElement | null)?.closest('button')) return
      dragging = true
      pipHandle.setPointerCapture(event.pointerId)
      pipShell.classList.add('is-dragging')
      startPointerX = event.clientX
      startPointerY = event.clientY
      startOffsetX = pipOffsetX
      startOffsetY = pipOffsetY
      const rect = pipShell.getBoundingClientRect()
      shellWidth = rect.width
      shellHeight = rect.height
      baseRight = rect.right - pipOffsetX
      baseBottom = rect.bottom - pipOffsetY
    })

    pipHandle.addEventListener('pointermove', (event) => {
      if (!dragging) return
      const margin = 12
      const minX = margin - (baseRight - shellWidth)
      const maxX = window.innerWidth - margin - baseRight
      const minY = margin - (baseBottom - shellHeight)
      const maxY = window.innerHeight - margin - baseBottom

      pipOffsetX = Math.min(maxX, Math.max(minX, startOffsetX + (event.clientX - startPointerX)))
      pipOffsetY = Math.min(maxY, Math.max(minY, startOffsetY + (event.clientY - startPointerY)))
      pipShell.style.transform = `translate3d(${pipOffsetX.toFixed(1)}px, ${pipOffsetY.toFixed(1)}px, 0)`
    })

    const endDrag = (event: PointerEvent) => {
      if (!dragging) return
      dragging = false
      pipShell.classList.remove('is-dragging')
      try {
        pipHandle.releasePointerCapture(event.pointerId)
      } catch {}
    }

    pipHandle.addEventListener('pointerup', endDrag)
    pipHandle.addEventListener('pointercancel', endDrag)
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    try {
      const area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.left = '-9999px'
      document.body.append(area)
      area.select()
      const ok = document.execCommand('copy')
      area.remove()
      return ok
    } catch {
      return false
    }
  }
}

/** Inline Prompt variable editing + sibling sync + SVG path-morph copy button */
function wirePromptWorkspace() {
  const cards = [...document.querySelectorAll<HTMLElement>('[data-prompt-card]')]
  for (const card of cards) {
    const template = card.dataset.promptTemplate ?? ''
    const vars = [...card.querySelectorAll<HTMLElement>('.prompt-var')]
    const copyBtn = card.querySelector<HTMLButtonElement>('[data-prompt-copy]')
    const copyLabel = copyBtn?.querySelector<HTMLElement>('[data-copy-label]')
    const resetBtn = card.querySelector<HTMLButtonElement>('[data-prompt-reset]')
    const values = new Map<string, string>()

    const syncResetVisibility = () => {
      if (resetBtn) resetBtn.hidden = values.size === 0
    }

    for (const tokenEl of vars) {
      const varName = tokenEl.dataset.varName ?? ''
      const defaultToken = tokenEl.dataset.varToken ?? `{${varName}}`

      tokenEl.addEventListener('focus', () => {
        if (tokenEl.textContent?.trim() === defaultToken) {
          const sel = window.getSelection()
          const range = document.createRange()
          range.selectNodeContents(tokenEl)
          sel?.removeAllRanges()
          sel?.addRange(range)
        }
      })

      tokenEl.addEventListener('keydown', (event) => {
        if (event.isComposing || event.keyCode === 229) return
        if (event.key === 'Enter') {
          event.preventDefault()
          tokenEl.blur()
        }
      })

      tokenEl.addEventListener('input', () => {
        const cleaned = (tokenEl.textContent ?? '').replace(/\r?\n/g, ' ')
        const trimmed = cleaned.trim()
        const isEdited = Boolean(trimmed) && trimmed !== defaultToken

        if (isEdited) values.set(varName, cleaned)
        else values.delete(varName)

        for (const sibling of vars) {
          if (sibling.dataset.varName !== varName) continue
          sibling.classList.toggle('is-edited', isEdited)
          if (sibling !== tokenEl) {
            sibling.textContent = isEdited ? cleaned : defaultToken
          }
        }
        syncResetVisibility()
      })

      tokenEl.addEventListener('blur', () => {
        const trimmed = (tokenEl.textContent ?? '').trim()
        if (!trimmed) {
          tokenEl.textContent = defaultToken
          values.delete(varName)
          for (const sibling of vars) {
            if (sibling.dataset.varName === varName) {
              sibling.textContent = defaultToken
              sibling.classList.remove('is-edited')
            }
          }
          syncResetVisibility()
        }
      })
    }

    resetBtn?.addEventListener('click', () => {
      values.clear()
      for (const tokenEl of vars) {
        const defaultToken = tokenEl.dataset.varToken ?? ''
        tokenEl.textContent = defaultToken
        tokenEl.classList.remove('is-edited')
      }
      syncResetVisibility()
    })

    let copyTimer = 0
    copyBtn?.addEventListener('click', async () => {
      const rendered = template.replace(/(\{\{?([a-zA-Z0-9_]+)\}?\})/g, (raw, _whole, name: string) => {
        return values.get(name) ?? raw
      })
      const ok = await copyText(rendered)
      if (!ok) return
      copyBtn.classList.add('is-copied')
      if (copyLabel) copyLabel.textContent = '已复制'
      window.clearTimeout(copyTimer)
      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove('is-copied')
        if (copyLabel) copyLabel.textContent = '复制'
      }, 1800)
    })
  }
}

/** Level 3 top 2px liquid-prism reading progress line (GPU transform scaleX) */
function wireReadingProgress(signal: AbortSignal) {
  const bar = document.querySelector<HTMLElement>('[data-reading-progress]')
  if (!bar) return

  let ticking = false
  const update = () => {
    ticking = false
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll))
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`
  }

  update()
  window.addEventListener(
    'scroll',
    () => {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    },
    { passive: true, signal },
  )
  window.addEventListener('resize', update, { passive: true, signal })
}

/** Level 3 [ / ] keyboard shortcuts for previous / next lesson (with input & IME guard) */
function wireReadingShortcuts(signal: AbortSignal) {
  const article = document.querySelector<HTMLElement>('[data-lesson-record]')
  if (!article) return
  const prevHref = article.dataset.prevHref || ''
  const nextHref = article.dataset.nextHref || ''
  if (!prevHref && !nextHref) return

  window.addEventListener(
    'keydown',
    (event) => {
      if (event.isComposing || event.keyCode === 229) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target) || isTypingTarget(document.activeElement)) return

      if (event.key === '[' && prevHref) {
        event.preventDefault()
        void navigate(prevHref)
      } else if (event.key === ']' && nextHref) {
        event.preventDefault()
        void navigate(nextHref)
      }
    },
    { signal },
  )
}

interface ActiveAudioTrack {
  src: string
  serial: string
  title: string
  href: string
}

const AUDIO_RATES = [1, 1.25, 1.5, 1.75, 2] as const
let audioDockBound = false
let activeAudioTrack: ActiveAudioTrack | null = null
let audioMinimized = false
let audioRateIdx = 0

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '--:--'
  const total = Math.floor(seconds)
  const hrs = Math.floor(total / 3600)
  const mins = Math.floor((total % 3600) / 60)
  const secs = total % 60
  const mm = String(mins).padStart(2, '0')
  const ss = String(secs).padStart(2, '0')
  return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`
}

function syncPersistentAudioUi() {
  const dock = document.querySelector<HTMLElement>('[data-audio-dock]')
  const audio = document.querySelector<HTMLAudioElement>('#kb-global-audio')
  if (!dock || !audio) return

  const inline = document.querySelector<HTMLElement>('[data-audio-inline]')
  const inlineBand = document.querySelector<HTMLElement>('[data-audio-band]')
  const inlineSrc = inline?.dataset.audioSrc ?? ''
  const isSameTrackOnPage = Boolean(inline && activeAudioTrack && inlineSrc === activeAudioTrack.src)
  const isProbeOnPage = Boolean(inline && !activeAudioTrack && audio.getAttribute('src') === inlineSrc)

  const rate = AUDIO_RATES[audioRateIdx] ?? 1
  const rateText = `${rate}×`
  const cur = audio.currentTime || 0
  const dur = audio.duration
  const hasDur = Number.isFinite(dur) && dur > 0
  const sliderVal = hasDur ? String(Math.round((cur / dur) * 1000)) : '0'
  const timeText = `${formatClock(cur)} / ${hasDur ? formatClock(dur) : '--:--'}`
  const playing = !audio.paused && !audio.ended

  // Sync inline lesson controller (if present on current page)
  if (inline && inlineBand) {
    inlineBand.hidden = isSameTrackOnPage && audioMinimized
    const inlineRate = inline.querySelector<HTMLElement>('[data-audio-rate]')
    if (inlineRate) inlineRate.textContent = rateText

    if (isSameTrackOnPage || isProbeOnPage) {
      inline.classList.toggle('is-playing', isSameTrackOnPage && playing)
      const inlineTime = inline.querySelector<HTMLElement>('[data-audio-time]')
      const inlineSeek = inline.querySelector<HTMLInputElement>('[data-audio-seek]')
      if (inlineTime) inlineTime.textContent = timeText
      if (inlineSeek && document.activeElement !== inlineSeek) inlineSeek.value = sliderVal
    } else {
      inline.classList.remove('is-playing')
      const inlineTime = inline.querySelector<HTMLElement>('[data-audio-time]')
      const inlineSeek = inline.querySelector<HTMLInputElement>('[data-audio-seek]')
      if (inlineTime) inlineTime.textContent = '00:00 / --:--'
      if (inlineSeek) inlineSeek.value = '0'
    }
  }

  // Sync persistent bottom-right mini-player dock
  const showDock = Boolean(activeAudioTrack && (audioMinimized || !isSameTrackOnPage))
  dock.hidden = !showDock
  dock.classList.toggle('is-playing', playing)

  if (activeAudioTrack) {
    const dSerial = dock.querySelector<HTMLElement>('[data-dock-serial]')
    const dTitle = dock.querySelector<HTMLElement>('[data-dock-title]')
    const dLink = dock.querySelector<HTMLAnchorElement>('[data-dock-link]')
    const dTime = dock.querySelector<HTMLElement>('[data-dock-time]')
    const dRate = dock.querySelector<HTMLElement>('[data-dock-rate]')
    const dSeek = dock.querySelector<HTMLInputElement>('[data-dock-seek]')

    if (dSerial) dSerial.textContent = activeAudioTrack.serial
    if (dTitle) dTitle.textContent = activeAudioTrack.title
    if (dLink) dLink.href = activeAudioTrack.href
    if (dTime) dTime.textContent = timeText
    if (dRate) dRate.textContent = rateText
    if (dSeek && document.activeElement !== dSeek) dSeek.value = sliderVal
  }
}

function cycleAudioRate() {
  const audio = document.querySelector<HTMLAudioElement>('#kb-global-audio')
  audioRateIdx = (audioRateIdx + 1) % AUDIO_RATES.length
  const nextRate = AUDIO_RATES[audioRateIdx] ?? 1
  if (audio) audio.playbackRate = nextRate
  syncPersistentAudioUi()
}

function ensurePersistentAudioDock() {
  if (audioDockBound) return
  const dock = document.querySelector<HTMLElement>('[data-audio-dock]')
  const audio = document.querySelector<HTMLAudioElement>('#kb-global-audio')
  if (!dock || !audio) return
  audioDockBound = true

  for (const ev of ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange', 'ratechange', 'ended']) {
    audio.addEventListener(ev, syncPersistentAudioUi)
  }

  dock.querySelector<HTMLButtonElement>('[data-dock-toggle]')?.addEventListener('click', () => {
    if (!activeAudioTrack) return
    if (audio.paused) {
      audio.playbackRate = AUDIO_RATES[audioRateIdx] ?? 1
      void audio.play().catch(() => {})
    } else {
      audio.pause()
    }
  })

  dock.querySelector<HTMLButtonElement>('[data-dock-rate]')?.addEventListener('click', cycleAudioRate)

  dock.querySelector<HTMLInputElement>('[data-dock-seek]')?.addEventListener('input', (event) => {
    const input = event.currentTarget as HTMLInputElement
    const dur = audio.duration
    if (!Number.isFinite(dur) || dur <= 0) return
    audio.currentTime = (Number(input.value) / 1000) * dur
    syncPersistentAudioUi()
  })

  dock.querySelector<HTMLButtonElement>('[data-dock-expand]')?.addEventListener('click', () => {
    if (!activeAudioTrack) return
    audioMinimized = false
    const inline = document.querySelector<HTMLElement>('[data-audio-inline]')
    if (inline && inline.dataset.audioSrc === activeAudioTrack.src) {
      syncPersistentAudioUi()
    } else {
      void navigate(activeAudioTrack.href)
    }
  })

  dock.querySelector<HTMLAnchorElement>('[data-dock-link]')?.addEventListener('click', () => {
    audioMinimized = false
  })

  dock.querySelector<HTMLButtonElement>('[data-dock-close]')?.addEventListener('click', () => {
    audio.pause()
    activeAudioTrack = null
    audioMinimized = false
    syncPersistentAudioUi()
  })
}

function wireInlineAudioPage(signal: AbortSignal) {
  ensurePersistentAudioDock()
  const audio = document.querySelector<HTMLAudioElement>('#kb-global-audio')
  const inline = document.querySelector<HTMLElement>('[data-audio-inline]')

  if (inline && audio) {
    const src = inline.dataset.audioSrc ?? ''
    const serial = inline.dataset.audioSerial ?? ''
    const title = inline.dataset.audioTitle ?? ''
    const href = inline.dataset.audioHref ?? window.location.pathname

    // Preload metadata quietly when idle so total duration (e.g. 22:55) shows immediately
    if (!activeAudioTrack && src && audio.getAttribute('src') !== src) {
      audio.src = src
      audio.load()
    }

    const activateThisTrack = () => {
      const switched = !activeAudioTrack || activeAudioTrack.src !== src
      activeAudioTrack = { src, serial, title, href }
      if (switched && audio.getAttribute('src') !== src) {
        audio.src = src
        audio.load()
      }
      audio.playbackRate = AUDIO_RATES[audioRateIdx] ?? 1
    }

    inline.querySelector<HTMLButtonElement>('[data-audio-toggle]')?.addEventListener(
      'click',
      () => {
        const isCurrent = Boolean(activeAudioTrack && activeAudioTrack.src === src)
        activateThisTrack()
        audioMinimized = false
        if (isCurrent && !audio.paused) {
          audio.pause()
        } else {
          void audio.play().catch(() => {})
        }
        syncPersistentAudioUi()
      },
      { signal },
    )

    inline.querySelector<HTMLButtonElement>('[data-audio-rate]')?.addEventListener('click', cycleAudioRate, { signal })

    inline.querySelector<HTMLInputElement>('[data-audio-seek]')?.addEventListener(
      'input',
      (event) => {
        const input = event.currentTarget as HTMLInputElement
        if (!activeAudioTrack || activeAudioTrack.src !== src) {
          activateThisTrack()
        }
        const dur = audio.duration
        if (Number.isFinite(dur) && dur > 0) {
          audio.currentTime = (Number(input.value) / 1000) * dur
        }
        syncPersistentAudioUi()
      },
      { signal },
    )

    inline.querySelector<HTMLButtonElement>('[data-audio-minimize]')?.addEventListener(
      'click',
      () => {
        activateThisTrack()
        audioMinimized = true
        syncPersistentAudioUi()
      },
      { signal },
    )
  }

  syncPersistentAudioUi()
}

/** Collapsible top video player (e.g. ALG-03 explainer video) */
function wireCollapsibleVideo(signal: AbortSignal) {
  const box = document.querySelector<HTMLElement>('[data-video-box]')
  const btn = box?.querySelector<HTMLButtonElement>('[data-video-collapse]')
  const label = box?.querySelector<HTMLElement>('[data-video-collapse-label]')
  const stageWrap = box?.querySelector<HTMLElement>('[data-video-stage-wrap]')
  const videoEl = box?.querySelector<HTMLVideoElement>('[data-video-el]')
  if (!box || !btn || !stageWrap) return
  if (videoEl && videoEl.readyState === 0) {
    videoEl.load()
  }

  let collapsed = false
  const updateLabel = () => {
    if (!label) return
    const isEn = readLang() === 'en'
    label.textContent = collapsed
      ? isEn
        ? label.dataset.enClosed ?? 'Expand'
        : label.dataset.zhClosed ?? '展开'
      : isEn
        ? label.dataset.enOpen ?? 'Collapse'
        : label.dataset.zhOpen ?? '收起'
  }

  updateLabel()

  btn.addEventListener(
    'click',
    () => {
      collapsed = !collapsed
      if (collapsed && videoEl && !videoEl.paused) {
        videoEl.pause()
      }
      box.classList.toggle('is-collapsed', collapsed)
      stageWrap.hidden = collapsed
      btn.setAttribute('aria-expanded', String(!collapsed))
      updateLabel()
    },
    { signal },
  )

  window.addEventListener('kb:langchange', updateLabel, { signal })
}

function wireCopyPrompt() {
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-copy-prompt]')
  for (const btn of buttons) {
    let timer = 0
    btn.addEventListener('click', async () => {
      const text = btn.dataset.copyPrompt || ''
      if (!text) return
      const ok = await copyText(text)
      if (!ok) return
      const label = btn.querySelector<HTMLElement>('[data-copy-label]')
      const original = label ? label.textContent : btn.textContent
      btn.classList.add('is-copied')
      if (label) label.textContent = '已复制'
      else btn.textContent = '已复制'
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        btn.classList.remove('is-copied')
        if (label) label.textContent = original
        else btn.textContent = original
      }, 1800)
    })
  }
}

async function bootDiagrams() {
  const nodes = document.querySelectorAll<HTMLElement>('.mermaid')
  if (!nodes.length) return
  const { default: mermaid } = await import('mermaid')
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'antiscript',
    theme: 'neutral',
    fontFamily: '"Space Grotesk Variable", "PingFang SC", "Noto Sans SC", sans-serif',
    flowchart: { htmlLabels: true, curve: 'linear' },
  })
  await mermaid.run({ nodes: [...nodes] })
}

let lifecycleRegistered = false
let pageAbortController: AbortController | null = null

function mountCurrentPage() {
  pageAbortController?.abort()
  const controller = new AbortController()
  pageAbortController = controller
  const { signal } = controller

  wireThemeToggle(signal)
  wireLangToggle()
  wireMorphNav(signal)
  wireReadingMemory()
  wireReadingProgress(signal)
  wireReadingShortcuts(signal)
  wireInlineAudioPage(signal)
  wireCollapsibleVideo(signal)
  wireLivingCards()
  wireRecentMercury()
  wireTrackWorkspace(signal)
  wireNotesFilter(signal)
  wireYoutubeLite(signal)
  wirePromptWorkspace()
  wireCopyPrompt()
  try {
    wireReflect()
    wireLocalReflections()
  } catch {}
  void bootDiagrams().catch(() => {})
}

export function bootClient() {
  if (lifecycleRegistered) return
  lifecycleRegistered = true

  document.addEventListener('astro:before-swap', () => {
    pageAbortController?.abort()
    pageAbortController = null
  })

  document.addEventListener('astro:page-load', () => {
    mountCurrentPage()
  })

  // Fallback if astro:page-load already fired prior to module execution
  if (!pageAbortController) {
    mountCurrentPage()
  }
}
