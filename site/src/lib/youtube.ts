import type { FrontmatterYoutubeItem } from './frontmatter'
import type { ModuleId } from './paths'

export interface YoutubeVideoRef {
  videoId: string
  url: string
  title: string
  channel: string | null
  note: string | null
  thumbnailUrl: string
}

export interface VideoNoteSource {
  id: string
  title: string
  module: ModuleId
  moduleName: string
  href: string
}

export interface VideoNoteEntry extends YoutubeVideoRef {
  sources: VideoNoteSource[]
  updatedAt: string
}

const YT_ID_RE =
  /(?:https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/))([A-Za-z0-9_-]{11})/i

const MD_YT_LINK_RE =
  /\[([^\]]+)\]\((https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})[^)]*)\)(.*)/

export function extractYoutubeId(input: string): string | null {
  if (/^[A-Za-z0-9_-]{11}$/.test(input.trim())) return input.trim()
  const match = input.match(YT_ID_RE)
  return match?.[1] ?? null
}

function parseTrailingMeta(tail: string): { channel: string | null; note: string | null } {
  const cleaned = tail.trim().replace(/^[-–—:：]+\s*/, '')
  if (!cleaned) return { channel: null, note: null }

  // Pattern 1: （Fireship）：description
  const parenMatch = cleaned.match(/^[（(]([^）)]+)[）)]\s*[：:—–-]?\s*(.*)$/)
  if (parenMatch) {
    return {
      channel: parenMatch[1]?.trim() || null,
      note: parenMatch[2]?.trim() || null,
    }
  }

  // Pattern 2: StatQuest with Josh Starmer：description
  const colonIdx = cleaned.indexOf('：')
  if (colonIdx > 0 && colonIdx <= 60) {
    const left = cleaned.slice(0, colonIdx).trim()
    const right = cleaned.slice(colonIdx + 1).trim()
    return {
      channel: left || null,
      note: right || null,
    }
  }

  return { channel: null, note: cleaned }
}

function cleanTitleAndChannel(rawTitle: string, channel: string | null): { title: string; channel: string | null } {
  if (channel) return { title: rawTitle.trim(), channel }
  const embedded = rawTitle.match(/^(.+?)[（(]([^）)]+)[）)]$/)
  if (embedded && embedded[1] && embedded[2]) {
    return { title: embedded[1].trim(), channel: embedded[2].trim() }
  }
  return { title: rawTitle.trim(), channel: null }
}

export function extractYoutubeRefs(markdown: string, frontmatterItems: FrontmatterYoutubeItem[] = []): YoutubeVideoRef[] {
  const results: YoutubeVideoRef[] = []
  const seen = new Set<string>()

  const pushRef = (videoId: string, url: string, title: string, channel: string | null, note: string | null) => {
    if (seen.has(videoId)) return
    seen.add(videoId)
    results.push({
      videoId,
      url: url.startsWith('http') ? url : `https://www.youtube.com/watch?v=${videoId}`,
      title: title || `YouTube (${videoId})`,
      channel,
      note,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    })
  }

  for (const item of frontmatterItems) {
    const videoId = extractYoutubeId(item.url)
    if (!videoId) continue
    pushRef(videoId, item.url, item.title ?? `YouTube (${videoId})`, item.channel ?? null, item.note ?? null)
  }

  for (const line of markdown.split(/\r?\n/)) {
    if (!/youtube\.com|youtu\.be/i.test(line)) continue
    const matched = line.match(MD_YT_LINK_RE)
    if (!matched) continue
    const rawTitle = matched[1] ?? ''
    const url = matched[2] ?? ''
    const videoId = matched[3] ?? ''
    const tail = matched[4] ?? ''
    if (!videoId) continue
    const meta = parseTrailingMeta(tail)
    const normalized = cleanTitleAndChannel(rawTitle, meta.channel)
    pushRef(videoId, url, normalized.title, normalized.channel, meta.note)
  }

  return results
}
