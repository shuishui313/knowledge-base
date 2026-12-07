import matter from 'gray-matter'
import type { ModuleId, NoteSubType } from './paths'

export interface FrontmatterYoutubeItem {
  url: string
  title?: string
  channel?: string
  note?: string
}

export interface NormalizedFrontmatter {
  title?: string
  id?: string
  date?: string
  updated?: string
  category?: ModuleId
  subType?: 'lesson' | 'glossary' | 'algorithm' | NoteSubType
  tags: string[]
  summary?: string
  lang?: 'zh' | 'en'
  related: string[]
  youtube: FrontmatterYoutubeItem[]
  audio?: string
  video?: string
  featured: boolean
  draft: boolean
}

function asString(value: unknown): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed || undefined
  }
  if (typeof value === 'number') return String(value)
  return undefined
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => asString(item)).filter((item): item is string => Boolean(item))
  }
  const single = asString(value)
  return single ? [single] : []
}

function asYoutubeList(value: unknown): FrontmatterYoutubeItem[] {
  if (!value) return []
  const items = Array.isArray(value) ? value : [value]
  const out: FrontmatterYoutubeItem[] = []
  for (const item of items) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ url: item.trim() })
    } else if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>
      const url = asString(rec.url) ?? asString(rec.id)
      if (url) {
        out.push({
          url,
          title: asString(rec.title),
          channel: asString(rec.channel),
          note: asString(rec.note),
        })
      }
    }
  }
  return out
}

const VALID_CATEGORIES = new Set<ModuleId>(['fde', 'ai', 'algorithms', 'notes'])
const VALID_SUBTYPES = new Set(['lesson', 'glossary', 'algorithm', 'video', 'article', 'prompt'])

export function parseFrontmatter(raw: string): { data: NormalizedFrontmatter; content: string; hasFrontmatter: boolean } {
  const cleaned = raw.replace(/^\uFEFF/, '')
  const hasFrontmatter = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/.test(cleaned)
  if (!hasFrontmatter) {
    return {
      hasFrontmatter: false,
      content: cleaned,
      data: {
        tags: [],
        related: [],
        youtube: [],
        featured: false,
        draft: false,
      },
    }
  }

  const parsed = matter(cleaned)
  const d = (parsed.data ?? {}) as Record<string, unknown>
  const rawCat = asString(d.category) as ModuleId | undefined
  const rawSub = asString(d.subType) as NormalizedFrontmatter['subType'] | undefined
  const rawLang = asString(d.lang)

  return {
    hasFrontmatter: true,
    content: parsed.content,
    data: {
      title: asString(d.title),
      id: asString(d.id),
      date: asString(d.date),
      updated: asString(d.updated),
      category: rawCat && VALID_CATEGORIES.has(rawCat) ? rawCat : undefined,
      subType: rawSub && VALID_SUBTYPES.has(rawSub) ? rawSub : undefined,
      tags: asStringArray(d.tags),
      summary: asString(d.summary),
      lang: rawLang === 'en' ? 'en' : rawLang === 'zh' ? 'zh' : undefined,
      related: asStringArray(d.related),
      youtube: asYoutubeList(d.youtube),
      audio: asString(d.audio),
      video: asString(d.video),
      featured: Boolean(d.featured),
      draft: Boolean(d.draft),
    },
  }
}
