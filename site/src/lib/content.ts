import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseFrontmatter } from './frontmatter'
import { getFileTimestamps } from './git'
import { githubBlob, sitePath, type ModuleId, type TrackId } from './paths'
import { loadPromptTemplates, type PromptTemplateEntry } from './prompts'
import { renderMarkdown, type SectionHeading } from './render'
import { extractYoutubeRefs, type VideoNoteEntry, type YoutubeVideoRef } from './youtube'

const NOTES_ROOT = fileURLToPath(new URL('../../../notes', import.meta.url))
const REPO_ROOT = dirname(NOTES_ROOT)
const PUBLIC_ROOT = fileURLToPath(new URL('../../public', import.meta.url))

function resolveMediaUrl(raw: string | undefined): string | null {
  const trimmed = (raw ?? '').trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith('/knowledge-base/')) return trimmed
  const cleanRel = trimmed.replace(/^\/+/, '')
  return `/knowledge-base/${cleanRel}`
}

function resolveVideoPoster(videoUrl: string | null): string | null {
  if (!videoUrl) return null
  const prefix = '/knowledge-base/'
  if (videoUrl.startsWith(prefix)) {
    const rel = videoUrl.slice(prefix.length)
    const stem = rel.replace(/\.[a-z0-9]+$/i, '')
    for (const ext of ['webp', 'jpg', 'png', 'svg']) {
      const candidate = `${stem}-poster.${ext}`
      if (existsSync(join(PUBLIC_ROOT, candidate))) {
        return `${prefix}${candidate}`
      }
    }
  }
  return sitePath('/og-cover.svg')
}

export interface LessonLink {
  serial: string
  title: string
  href: string
}

export interface Lesson {
  track: TrackId
  serial: string
  title: string
  titleEn: string | null
  pageTitle: string
  date: string | null
  updatedAt: string
  day: string | null
  theme: string | null
  themeEn: string | null
  difficulty: string | null
  difficultyEn: string | null
  term: string | null
  interviewFrequency: string | null
  scenario: string | null
  tags: string[]
  filename: string
  githubUrl: string
  href: string
  description: string
  html: string
  sections: SectionHeading[]
  showToc: boolean
  hasQuizAnswer: boolean
  youtube: YoutubeVideoRef[]
  audio: string | null
  video: string | null
  videoPoster: string | null
  featured: boolean
  lang: 'zh' | 'en'
  hasFrontmatter: boolean
  related: LessonLink[]
  prev: LessonLink | null
  next: LessonLink | null
}

export interface Track {
  id: TrackId
  name: string
  nameEn: string
  shortName: string
  navLabel: string
  navLabelEn: string
  promise: string
  promiseEn: string
  lede: string
  href: string
  enHref: string
  count: number
  rangeLabel: string
  lessons: Lesson[]
}

export interface ArticleNoteEntry {
  id: string
  slug: string
  filename: string
  sourceDir: string
  subType: 'article' | 'video'
  title: string
  summary: string
  tags: string[]
  html: string
  sections: SectionHeading[]
  youtube: YoutubeVideoRef[]
  audio: string | null
  video: string | null
  videoPoster: string | null
  href: string
  githubUrl: string
  date: string | null
  updatedAt: string
  lang: 'zh' | 'en'
  hasFrontmatter: boolean
}

export interface RecentUpdateItem {
  id: string
  title: string
  titleEn: string | null
  module: ModuleId
  moduleName: string
  href: string
  updatedAt: string
  date: string | null
}

export interface ContentStats {
  totalDocuments: number
  byModule: {
    fde: { count: number; enIndexed: number; youtubeFiles: number; youtubeMentions: number }
    ai: { count: number; enIndexed: number; youtubeFiles: number; youtubeMentions: number }
    algorithms: { count: number; enIndexed: number; youtubeFiles: number; youtubeMentions: number }
    prompts: { count: number; enIndexed: number; totalVariables: number }
    articles: { count: number }
    videos: { uniqueCount: number; totalMentions: number }
  }
  byLang: {
    zhBodies: number
    enBodies: number
    enIndexedEntries: number
  }
  frontmatterFiles: number
}

const TRACK_META: Record<
  TrackId,
  {
    name: string
    nameEn: string
    shortName: string
    navLabel: string
    navLabelEn: string
    dir: string
    promise: string
    promiseEn: string
  }
> = {
  fde: {
    name: 'FDE 短课',
    nameEn: 'HK FDE Lessons',
    shortName: 'FDE 短课',
    navLabel: '短课',
    navLabelEn: 'Lessons',
    dir: 'hk-fde',
    promise: '按真实 FDE 项目生命周期编排，覆盖需求发现、系统集成、LLM 应用与部署交付。',
    promiseEn: 'Structured around a real FDE engagement from discovery and integration to LLM apps and deployment.',
  },
  ai: {
    name: 'AI 科普',
    nameEn: 'AI Glossary',
    shortName: 'AI 科普',
    navLabel: '科普',
    navLabelEn: 'Glossary',
    dir: 'ai-glossary',
    promise: '面向生产与面试的 AI 核心名词，拆解原理、失效边界与工程防线。',
    promiseEn: 'Core AI terms for production and interviews: mechanisms, failure modes, and engineering guardrails.',
  },
  algorithms: {
    name: 'AI 算法',
    nameEn: 'AI Algorithms',
    shortName: 'AI 算法',
    navLabel: '算法',
    navLabelEn: 'Algorithms',
    dir: 'ai-algorithms',
    promise: '从线性基线到大模型落地，聚焦适用场景、不适用边界与业务表达。',
    promiseEn: 'From linear baselines to LLM deployment, focused on applicability, boundaries, and business framing.',
  },
}

const FIXED_NOTE_DIRS = new Set(['hk-fde', 'ai-glossary', 'ai-algorithms'])

const PREFIX: Record<TrackId, string> = {
  fde: 'FDE',
  ai: 'AI',
  algorithms: 'ALG',
}

function readText(path: string): string {
  return readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
}

function splitRow(line: string): string[] {
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isSeparator(cells: string[]): boolean {
  return cells.length > 0 && cells.every((cell) => /^:?-+:?$/.test(cell))
}

function firstTable(markdown: string): { headers: string[]; rows: string[][] } {
  const lines = markdown.split(/\r?\n/).map((line) => line.trim())
  const start = lines.findIndex((line) => line.startsWith('|') && line.endsWith('|'))
  if (start < 0) return { headers: [], rows: [] }
  const headers = splitRow(lines[start] ?? '')
  const rows: string[][] = []
  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (!line.startsWith('|')) break
    const cells = splitRow(line)
    if (isSeparator(cells)) continue
    rows.push(cells)
  }
  return { headers, rows }
}

function column(headers: string[], row: string[], names: string[]): string {
  for (const name of names) {
    const index = headers.indexOf(name)
    if (index >= 0) return (row[index] ?? '').trim()
  }
  return ''
}

function parseLinkCell(cell: string): { text: string; href: string | null } {
  const matched = cell.match(/\[([^\]]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/)
  if (!matched) return { text: cell.replace(/\s*\(in Chinese\)\s*$/i, '').trim(), href: null }
  return { text: (matched[1] ?? '').trim(), href: (matched[2] ?? '').trim() }
}

function readLede(markdown: string): string {
  const lines = markdown.split(/\r?\n/)
  let index = lines[0]?.startsWith('#') ? 1 : 0
  const buffer: string[] = []
  for (; index < lines.length; index++) {
    const line = (lines[index] ?? '').trim()
    if (line.startsWith('**中文**') || line.startsWith('[中文]')) break
    if (!line) {
      if (buffer.length) break
      continue
    }
    if (line.startsWith('#')) break
    buffer.push(line)
  }
  const lede = buffer.join(' ')
  const mark = '先做再打开。'
  const cut = lede.indexOf(mark)
  if (cut >= 0) return lede.slice(0, cut + mark.length)
  return lede
}

function field(line: string, label: string): string | null {
  const matched = line.match(new RegExp(`\\*\\*${label}\\*\\*\\s*([^·]+?)\\s*(?:·|$)`))
  return matched?.[1]?.trim() || null
}

function parseMetaLine(line: string | null): {
  serial: string | null
  date: string | null
  day: string | null
  theme: string | null
  difficulty: string | null
  interviewFrequency: string | null
} {
  if (!line) {
    return { serial: null, date: null, day: null, theme: null, difficulty: null, interviewFrequency: null }
  }
  return {
    serial: line.match(/\*\*((?:FDE|AI|ALG)-\d+)\*\*/)?.[1] ?? null,
    date: line.match(/\*\*(\d{4}-\d{2}-\d{2})\*\*/)?.[1] ?? null,
    day: line.match(/Day\s+(\d+)/i)?.[1] ?? null,
    theme: field(line, '主题板块') ?? field(line, '分类'),
    difficulty: field(line, '难度'),
    interviewFrequency: field(line, '面试频率'),
  }
}

function splitDocument(raw: string): { pageTitle: string | null; metaLine: string | null; body: string } {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  let index = 0
  while (index < lines.length && lines[index]?.trim() === '') index += 1
  let pageTitle: string | null = null
  if (lines[index]?.startsWith('# ')) {
    pageTitle = lines[index]?.slice(2).trim() ?? null
    index += 1
  }
  while (index < lines.length && lines[index]?.trim() === '') index += 1
  let metaLine: string | null = null
  if (lines[index] && /^\*\*(?:FDE|AI|ALG)-\d+\*\*/.test(lines[index]!.trim())) {
    metaLine = lines[index]!.trim()
    index += 1
  }
  while (index < lines.length && lines[index]?.trim() === '') index += 1
  return { pageTitle, metaLine, body: `${lines.slice(index).join('\n').trim()}\n` }
}

function plain(markdown: string): string {
  return markdown
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)]\([^)]*\)/g, '$1')
    .replace(/[*_~`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function firstParagraph(markdown: string): string {
  const lines = markdown.split(/\r?\n/)
  const buffer: string[] = []
  for (const line of lines) {
    const text = line.trim()
    if (!text) {
      if (buffer.length) break
      continue
    }
    if (
      /^#{1,6}\s/.test(text) ||
      text.startsWith('|') ||
      text.startsWith('<') ||
      text.startsWith('```') ||
      text === '---'
    ) {
      if (buffer.length) break
      continue
    }
    buffer.push(text)
  }
  return plain(buffer.join(' '))
}

function clip(value: string, max = 140): string {
  const text = value.replace(/\s+/g, ' ').trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const punctuation = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('，'))
  const base = punctuation > 60 ? cut.slice(0, punctuation + 1) : cut
  return `${base.replace(/[，、\s]+$/u, '')}…`
}

function prefer(...values: Array<string | null | undefined>): string | null {
  for (const val of values) {
    const trimmed = (val ?? '').trim()
    if (trimmed) return trimmed
  }
  return null
}

function dayLabel(day: string | null): string | null {
  if (!day) return null
  return /^day\s/i.test(day) ? day : `Day ${day}`
}

function rangeLabel(lessons: Lesson[]): string {
  if (lessons.length === 0) return '—'
  const first = lessons[0]?.serial
  const last = lessons[lessons.length - 1]?.serial
  if (!first) return '—'
  if (lessons.length === 1 || first === last) return first
  return `${first} – ${last}`
}

function filenameFallbackTitle(filename: string): string {
  return filename
    .replace(/\.md$/i, '')
    .replace(/^(?:FDE|AI|ALG)-\d+-(?:\d{4}-\d{2}-\d{2}-)?/, '')
    .replace(/-/g, ' ')
    .trim()
}

interface BilingualRowMeta {
  title: string | null
  theme: string | null
  difficulty: string | null
}

function parseEnglishIndexMap(markdown: string): Map<string, BilingualRowMeta> {
  const map = new Map<string, BilingualRowMeta>()
  const { headers, rows } = firstTable(markdown)
  for (const row of rows) {
    const serial = column(headers, row, ['No.'])
    const linked = parseLinkCell(column(headers, row, ['Title', 'Note']))
    if (!serial) continue
    map.set(serial, {
      title: linked.text || null,
      theme: prefer(column(headers, row, ['Theme', 'Category', 'Topic'])),
      difficulty: prefer(column(headers, row, ['Level'])),
    })
  }
  return map
}

const CURATED_RELATED: Record<string, string[]> = {
  'AI-01': ['FDE-01', 'AI-02', 'AI-03'],
  'AI-02': ['AI-01', 'AI-03', 'FDE-01'],
  'AI-03': ['AI-01', 'AI-02', 'FDE-01'],
  'ALG-01': ['FDE-01'],
  'ALG-02': ['ALG-01', 'FDE-01'],
  'ALG-03': ['ALG-02', 'ALG-01'],
  'ALG-04': ['ALG-03', 'ALG-02'],
  'ALG-05': ['ALG-04', 'ALG-03'],
  'ALG-06': ['ALG-03', 'ALG-05'],
  'ALG-07': ['ALG-06', 'ALG-03'],
  'ALG-08': ['ALG-02', 'ALG-07'],
  'ALG-09': ['ALG-02', 'ALG-08'],
  'ALG-10': ['ALG-05', 'ALG-09'],
  'ALG-11': ['ALG-02', 'ALG-10'],
  'ALG-12': ['ALG-02', 'ALG-11'],
  'ALG-13': ['ALG-11', 'ALG-12'],
  'ALG-14': ['ALG-11', 'ALG-13'],
  'ALG-15': ['ALG-04', 'ALG-14'],
  'ALG-16': ['ALG-15', 'ALG-14'],
  'ALG-17': ['ALG-16', 'ALG-15'],
  'ALG-18': ['ALG-17', 'ALG-12'],
  'ALG-19': ['ALG-18', 'ALG-16'],
  'ALG-20': ['ALG-07', 'ALG-12'],
}

function topicsInFdeLesson(source: string): string[] {
  const hits: string[] = []
  if (source.includes('幻觉')) hits.push('AI-01')
  if (source.includes('检索增强') || /\bRAG\b/.test(source)) hits.push('AI-02')
  if (source.includes('工具调用') || source.includes('函数调用')) hits.push('AI-03')
  return hits
}

function wantsToc(track: TrackId, count: number): boolean {
  if (track === 'fde') return count >= 8
  return count >= 6
}

function serialNumber(serial: string): number {
  const matched = serial.match(/-(\d+)$/)
  return matched ? Number(matched[1]) : 9999
}

interface LoadedStore {
  tracks: Track[]
  prompts: PromptTemplateEntry[]
  articles: ArticleNoteEntry[]
  videoNotes: VideoNoteEntry[]
  recent: RecentUpdateItem[]
  stats: ContentStats
}

let storeCache: LoadedStore | null = null

function loadTrack(id: TrackId, topicHits: Map<string, string[]>): Track {
  const meta = TRACK_META[id]
  const dir = join(NOTES_ROOT, meta.dir)
  const readmePath = join(dir, 'README.md')
  const englishPath = join(dir, 'README.en.md')
  const readme = existsSync(readmePath) ? readText(readmePath) : ''
  const enMap = existsSync(englishPath) ? parseEnglishIndexMap(readText(englishPath)) : new Map<string, BilingualRowMeta>()

  const { headers, rows } = firstTable(readme)
  const indexedByFile = new Map<string, { serial: string; row: string[]; linkedText: string }>()
  const orderedFiles: string[] = []

  for (const row of rows) {
    const serial = column(headers, row, ['编号'])
    const linked = parseLinkCell(column(headers, row, ['标题', '笔记']))
    if (!serial || !linked.href) continue
    let filename = linked.href.split('/').pop() ?? ''
    try {
      filename = decodeURIComponent(filename)
    } catch {
      // keep raw
    }
    if (!filename || !existsSync(join(dir, filename))) continue
    indexedByFile.set(filename, { serial, row, linkedText: linked.text })
    orderedFiles.push(filename)
  }

  // Zero-invasive discovery: also include any markdown files on disk not yet added to README.md
  const diskFiles = readdirSync(dir)
    .filter((file) => file.endsWith('.md') && !/^README(\.[a-z]+)?\.md$/i.test(file))
    .sort()
  for (const file of diskFiles) {
    if (!indexedByFile.has(file)) {
      orderedFiles.push(file)
    }
  }

  const lessons: Lesson[] = []

  for (const filename of orderedFiles) {
    const fullPath = join(dir, filename)
    const raw = readText(fullPath)
    const { data: fm, content, hasFrontmatter } = parseFrontmatter(raw)
    if (fm.draft) continue

    const doc = splitDocument(content)
    const metaLine = parseMetaLine(doc.metaLine)
    const indexed = indexedByFile.get(filename)
    const fileSerial = filename.match(/^(FDE|AI|ALG)-\d+/)?.[0] ?? null
    const serial =
      fm.id ??
      indexed?.serial ??
      metaLine.serial ??
      fileSerial ??
      `${PREFIX[id]}-${String(lessons.length + 1).padStart(2, '0')}`

    const enMeta = enMap.get(serial)
    const row = indexed?.row ?? []
    const timestamps = getFileTimestamps(REPO_ROOT, fullPath)
    const dateFromFilename = filename.match(/(\d{4}-\d{2}-\d{2})/)?.[1] ?? null
    const date = prefer(
      fm.date,
      column(headers, row, ['日期', '收录日期']),
      metaLine.date,
      dateFromFilename,
      timestamps.createdAt.slice(0, 10),
    )
    const updatedAt = fm.updated ?? timestamps.updatedAt
    const theme = prefer(column(headers, row, ['主题板块', '主题', '分类']), metaLine.theme)
    const difficulty = prefer(column(headers, row, ['难度']), metaLine.difficulty)
    const term = prefer(column(headers, row, ['术语']))
    const scenario = prefer(column(headers, row, ['适用场景']))
    const interviewFrequency = prefer(column(headers, row, ['面试频率']), metaLine.interviewFrequency)

    const fallbackTitle = filenameFallbackTitle(filename)
    const title = prefer(fm.title, indexed?.linkedText, doc.pageTitle, fallbackTitle) ?? serial
    const pageTitle = prefer(fm.title, doc.pageTitle, indexed?.linkedText, fallbackTitle) ?? serial

    if (id === 'fde') {
      topicHits.set(serial, [...fm.related, ...topicsInFdeLesson(content)])
    } else if (fm.related.length > 0) {
      topicHits.set(serial, fm.related)
    }

    const youtube = extractYoutubeRefs(doc.body, fm.youtube)
    const rendered = renderMarkdown(doc.body, { module: id, sourceDir: `notes/${meta.dir}` })
    const derivedTags = [theme, difficulty, term].filter((v): v is string => Boolean(v))
    const tags = fm.tags.length > 0 ? fm.tags : [...new Set(derivedTags)]

    const audioUrl = resolveMediaUrl(fm.audio)
    const videoUrl = resolveMediaUrl(fm.video)

    lessons.push({
      track: id,
      serial,
      title,
      titleEn: enMeta?.title ?? null,
      pageTitle,
      date,
      updatedAt,
      day: dayLabel(prefer(column(headers, row, ['Day']), metaLine.day)),
      theme,
      themeEn: enMeta?.theme ?? null,
      difficulty,
      difficultyEn: enMeta?.difficulty ?? null,
      term,
      interviewFrequency,
      scenario,
      tags,
      filename,
      githubUrl: githubBlob(`notes/${meta.dir}/${filename}`),
      href: sitePath(`/${id}/${serial}`),
      description: clip(fm.summary ?? firstParagraph(doc.body) ?? scenario ?? pageTitle),
      html: rendered.html,
      sections: rendered.sections,
      showToc: wantsToc(id, rendered.sections.length),
      hasQuizAnswer: rendered.hasQuizAnswer,
      youtube,
      audio: audioUrl,
      video: videoUrl,
      videoPoster: resolveVideoPoster(videoUrl),
      featured: fm.featured,
      lang: fm.lang ?? 'zh',
      hasFrontmatter,
      related: [],
      prev: null,
      next: null,
    })
  }

  lessons.forEach((lesson, index) => {
    const prev = lessons[index - 1]
    const next = lessons[index + 1]
    lesson.prev = prev ? { serial: prev.serial, title: prev.title, href: prev.href } : null
    lesson.next = next ? { serial: next.serial, title: next.title, href: next.href } : null
  })

  return {
    id,
    name: meta.name,
    nameEn: meta.nameEn,
    shortName: meta.shortName,
    navLabel: meta.navLabel,
    navLabelEn: meta.navLabelEn,
    promise: meta.promise,
    promiseEn: meta.promiseEn,
    lede: readLede(readme),
    href: sitePath(`/${id}`),
    enHref: githubBlob(`notes/${meta.dir}/README.en.md`),
    count: lessons.length,
    rangeLabel: rangeLabel(lessons),
    lessons,
  }
}

function scanStandaloneArticles(): ArticleNoteEntry[] {
  if (!existsSync(NOTES_ROOT)) return []
  const articles: ArticleNoteEntry[] = []

  const scanDir = (dirPath: string, relDir: string) => {
    for (const entry of readdirSync(dirPath).sort()) {
      const full = join(dirPath, entry)
      const st = statSync(full)
      if (st.isDirectory()) {
        if (relDir === 'notes' && FIXED_NOTE_DIRS.has(entry)) continue
        scanDir(full, `${relDir}/${entry}`)
        continue
      }
      if (!entry.endsWith('.md') || /^README(\.[a-z]+)?\.md$/i.test(entry)) continue
      const raw = readText(full)
      const { data: fm, content, hasFrontmatter } = parseFrontmatter(raw)
      if (fm.draft) continue

      const doc = splitDocument(content)
      const slug = fm.id ?? entry.replace(/\.md$/i, '')
      const title = prefer(fm.title, doc.pageTitle, filenameFallbackTitle(entry)) ?? slug
      const youtube = extractYoutubeRefs(doc.body, fm.youtube)
      const subType: 'article' | 'video' =
        fm.subType === 'video' ? 'video' : fm.subType === 'article' ? 'article' : youtube.length > 0 && doc.body.length < 600 ? 'video' : 'article'
      const rendered = renderMarkdown(doc.body, { module: 'notes', sourceDir: relDir })
      const timestamps = getFileTimestamps(REPO_ROOT, full)

      const audioUrl = resolveMediaUrl(fm.audio)
      const videoUrl = resolveMediaUrl(fm.video)

      articles.push({
        id: slug,
        slug,
        filename: entry,
        sourceDir: relDir,
        subType,
        title,
        summary: clip(fm.summary ?? firstParagraph(doc.body) ?? title),
        tags: fm.tags,
        html: rendered.html,
        sections: rendered.sections,
        youtube,
        audio: audioUrl,
        video: videoUrl,
        videoPoster: resolveVideoPoster(videoUrl),
        href: sitePath(`/notes/${slug}`),
        githubUrl: githubBlob(`${relDir}/${entry}`),
        date: fm.date ?? timestamps.createdAt.slice(0, 10),
        updatedAt: fm.updated ?? timestamps.updatedAt,
        lang: fm.lang ?? 'zh',
        hasFrontmatter,
      })
    }
  }

  scanDir(NOTES_ROOT, 'notes')
  return articles
}

function attachRelated(tracks: Track[], topicHits: Map<string, string[]>) {
  const bySerial = new Map(tracks.flatMap((track) => track.lessons).map((lesson) => [lesson.serial, lesson]))
  for (const track of tracks) {
    for (const lesson of track.lessons) {
      const serials = [...(CURATED_RELATED[lesson.serial] ?? []), ...(topicHits.get(lesson.serial) ?? [])]
      const seen = new Set<string>()
      lesson.related = []
      for (const serial of serials) {
        if (serial === lesson.serial || seen.has(serial)) continue
        const target = bySerial.get(serial)
        if (!target) continue
        seen.add(serial)
        lesson.related.push({ serial: target.serial, title: target.title, href: target.href })
      }
    }
  }
}

function aggregateVideoNotes(tracks: Track[], articles: ArticleNoteEntry[]): { entries: VideoNoteEntry[]; totalMentions: number } {
  const byVideoId = new Map<string, VideoNoteEntry>()
  let totalMentions = 0

  const ingest = (
    refs: YoutubeVideoRef[],
    source: { id: string; title: string; module: ModuleId; moduleName: string; href: string },
    updatedAt: string,
  ) => {
    for (const ref of refs) {
      totalMentions += 1
      const existing = byVideoId.get(ref.videoId)
      if (!existing) {
        byVideoId.set(ref.videoId, {
          ...ref,
          sources: [source],
          updatedAt,
        })
      } else {
        if (!existing.sources.some((s) => s.href === source.href)) {
          existing.sources.push(source)
        }
        if (updatedAt > existing.updatedAt) existing.updatedAt = updatedAt
        if (!existing.channel && ref.channel) existing.channel = ref.channel
        if (!existing.note && ref.note) existing.note = ref.note
      }
    }
  }

  for (const track of tracks) {
    for (const lesson of track.lessons) {
      ingest(
        lesson.youtube,
        {
          id: lesson.serial,
          title: lesson.title,
          module: track.id,
          moduleName: track.shortName,
          href: lesson.href,
        },
        lesson.updatedAt,
      )
    }
  }

  for (const article of articles) {
    ingest(
      article.youtube,
      {
        id: article.id,
        title: article.title,
        module: 'notes',
        moduleName: '笔记',
        href: article.href,
      },
      article.updatedAt,
    )
  }

  const entries = [...byVideoId.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return { entries, totalMentions }
}

function buildRecentUpdates(
  tracks: Track[],
  prompts: PromptTemplateEntry[],
  articles: ArticleNoteEntry[],
): RecentUpdateItem[] {
  const pool: RecentUpdateItem[] = []

  for (const track of tracks) {
    for (const lesson of track.lessons) {
      pool.push({
        id: lesson.serial,
        title: lesson.title,
        titleEn: lesson.titleEn,
        module: track.id,
        moduleName: track.shortName,
        href: lesson.href,
        updatedAt: lesson.updatedAt,
        date: lesson.date,
      })
    }
  }

  for (const prompt of prompts) {
    pool.push({
      id: prompt.slug,
      title: prompt.title,
      titleEn: prompt.titleEn,
      module: 'notes',
      moduleName: 'Prompt',
      href: prompt.href,
      updatedAt: prompt.updatedAt,
      date: prompt.date,
    })
  }

  for (const article of articles) {
    pool.push({
      id: article.id,
      title: article.title,
      titleEn: null,
      module: 'notes',
      moduleName: '笔记',
      href: article.href,
      updatedAt: article.updatedAt,
      date: article.date,
    })
  }

  return pool.sort((a, b) => {
    if (a.updatedAt !== b.updatedAt) return b.updatedAt.localeCompare(a.updatedAt)
    const dateA = a.date ?? '0000-00-00'
    const dateB = b.date ?? '0000-00-00'
    if (dateA !== dateB) return dateB.localeCompare(dateA)
    return serialNumber(b.id) - serialNumber(a.id)
  })
}

function loadStore(): LoadedStore {
  if (storeCache) return storeCache
  const topicHits = new Map<string, string[]>()
  const tracks = (['fde', 'ai', 'algorithms'] as const).map((id) => loadTrack(id, topicHits))
  attachRelated(tracks, topicHits)

  const prompts = loadPromptTemplates(REPO_ROOT)
  const articles = scanStandaloneArticles()
  const { entries: videoNotes, totalMentions } = aggregateVideoNotes(tracks, articles)
  const recent = buildRecentUpdates(tracks, prompts, articles)

  const fdeTrack = tracks.find((t) => t.id === 'fde')!
  const aiTrack = tracks.find((t) => t.id === 'ai')!
  const algTrack = tracks.find((t) => t.id === 'algorithms')!

  const trackStats = (t: Track) => ({
    count: t.lessons.length,
    enIndexed: t.lessons.filter((l) => Boolean(l.titleEn)).length,
    youtubeFiles: t.lessons.filter((l) => l.youtube.length > 0).length,
    youtubeMentions: t.lessons.reduce((sum, l) => sum + l.youtube.length, 0),
  })

  const allLessonList = tracks.flatMap((t) => t.lessons)
  const zhBodies =
    allLessonList.filter((l) => l.lang === 'zh').length +
    prompts.filter((p) => p.lang === 'zh').length +
    articles.filter((a) => a.lang === 'zh').length
  const enBodies =
    allLessonList.filter((l) => l.lang === 'en').length +
    prompts.filter((p) => p.lang === 'en').length +
    articles.filter((a) => a.lang === 'en').length
  const enIndexedEntries =
    allLessonList.filter((l) => Boolean(l.titleEn)).length + prompts.filter((p) => Boolean(p.titleEn)).length

  const stats: ContentStats = {
    totalDocuments: allLessonList.length + prompts.length + articles.length,
    byModule: {
      fde: trackStats(fdeTrack),
      ai: trackStats(aiTrack),
      algorithms: trackStats(algTrack),
      prompts: {
        count: prompts.length,
        enIndexed: prompts.filter((p) => Boolean(p.titleEn)).length,
        totalVariables: prompts.reduce((sum, p) => sum + p.variables.length, 0),
      },
      articles: {
        count: articles.length,
      },
      videos: {
        uniqueCount: videoNotes.length,
        totalMentions,
      },
    },
    byLang: {
      zhBodies,
      enBodies,
      enIndexedEntries,
    },
    frontmatterFiles:
      allLessonList.filter((l) => l.hasFrontmatter).length + articles.filter((a) => a.hasFrontmatter).length,
  }

  storeCache = { tracks, prompts, articles, videoNotes, recent, stats }
  return storeCache
}

export function loadTracks(): Track[] {
  return loadStore().tracks
}

export function getTrack(id: TrackId): Track {
  const track = loadTracks().find((item) => item.id === id)
  if (!track) throw new Error(`Unknown track ${id}`)
  return track
}

export function allLessons(): Lesson[] {
  return loadTracks().flatMap((track) => track.lessons)
}

export function allPrompts(): PromptTemplateEntry[] {
  return loadStore().prompts
}

export function allArticleNotes(): ArticleNoteEntry[] {
  return loadStore().articles
}

export function allVideoNotes(): VideoNoteEntry[] {
  return loadStore().videoNotes
}

export function recentUpdates(limit = 5): RecentUpdateItem[] {
  return loadStore().recent.slice(0, limit)
}

export function contentStats(): ContentStats {
  return loadStore().stats
}
