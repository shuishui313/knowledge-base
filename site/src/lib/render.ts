import rehypeKatex from 'rehype-katex'
import rehypeRaw from 'rehype-raw'
import rehypeSlug from 'rehype-slug'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'
import { visit } from 'unist-util-visit'
import { githubBlob, sitePath, type ModuleId, type TrackId } from './paths'
import { extractYoutubeId } from './youtube'

export interface RenderContext {
  module: ModuleId
  sourceDir: string
}

export type BandKind = 'narrative' | 'takeaway' | 'quiz' | 'interview' | 'watching'

export interface SectionHeading {
  id: string
  title: string
  kind: BandKind
}

type HastNode = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: HastNode[]
}

const SERIAL_RE = /^(FDE|AI|ALG)-\d+/

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function protect(source: string, pattern: RegExp, name: string): { text: string; slots: string[] } {
  const slots: string[] = []
  const text = source.replace(pattern, (match) => {
    const token = `\u0000${name}${slots.length}\u0000`
    slots.push(match)
    return token
  })
  return { text, slots }
}

function restore(text: string, slots: string[], name: string): string {
  return text.replace(new RegExp(`\\u0000${name}(\\d+)\\u0000`, 'g'), (_, index: string) => slots[Number(index)] ?? '')
}

/** Notes use $$…$$, \[…\] and \(…\). remark-math reads dollar delimiters. */
export function normalizeMath(source: string): string {
  const fenced = protect(source, /```[\s\S]*?```/g, 'FENCE')
  const coded = protect(fenced.text, /`[^`\n]*`/g, 'CODE')
  const normalized = coded.text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, expr: string) => `\n$$\n${expr.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, expr: string) => `$${expr}$`)
    .replace(/^\$\$([^\n]+?)\$\$[ \t]*$/gm, (_, expr: string) => `\n$$\n${expr.trim()}\n$$\n`)
  return restore(restore(normalized, coded.slots, 'CODE'), fenced.slots, 'FENCE')
}

function trackForSerial(prefix: string): TrackId {
  if (prefix === 'FDE') return 'fde'
  if (prefix === 'AI') return 'ai'
  return 'algorithms'
}

function rewriteUrl(url: string, ctx: RenderContext): string {
  if (!url || url.startsWith('#') || url.startsWith('mailto:') || /^https?:\/\//i.test(url)) return url
  const hashIndex = url.indexOf('#')
  const pathPart = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ''
  let decoded = pathPart
  try {
    decoded = decodeURIComponent(pathPart)
  } catch {
    decoded = pathPart
  }
  const baseName = decoded.split('/').pop() ?? ''

  if (baseName === 'README.en.md') {
    return githubBlob(`${ctx.sourceDir}/README.en.md`) + hash
  }
  if (baseName === 'README.md') {
    const folder = decoded.includes('ai-glossary')
      ? 'ai'
      : decoded.includes('ai-algorithms')
        ? 'algorithms'
        : decoded.includes('hk-fde')
          ? 'fde'
          : decoded.includes('prompt-templates')
            ? 'notes'
            : ctx.module
    return sitePath(`/${folder}`) + hash
  }
  const serial = baseName.match(SERIAL_RE)
  if (serial) {
    const prefix = serial[0].split('-')[0] ?? ''
    return sitePath(`/${trackForSerial(prefix)}/${serial[0]}`)
  }
  if (ctx.sourceDir === 'prompt-templates' && baseName.endsWith('.md')) {
    const slug = baseName.replace(/\.md$/i, '')
    return sitePath(`/notes/${slug}`) + hash
  }
  const relativePath = decoded.replace(/^\.\//, '')
  return githubBlob(`${ctx.sourceDir}/${relativePath}`)
}

function remarkRewriteLinks(ctx: RenderContext) {
  return (tree: unknown) => {
    visit(tree as never, 'link', (node: { url: string; data?: { hProperties?: Record<string, unknown> } }) => {
      node.url = rewriteUrl(node.url, ctx)
      const props: Record<string, unknown> = {}
      if (/^https?:\/\//i.test(node.url)) {
        props.target = '_blank'
        props.rel = 'noopener noreferrer'
      }
      if (/youtube\.com|youtu\.be/i.test(node.url)) props.className = ['yt-link']
      if (Object.keys(props).length > 0) {
        node.data = node.data ?? {}
        node.data.hProperties = { ...node.data.hProperties, ...props }
      }
    })
  }
}

function textOf(node: unknown): string {
  if (!node || typeof node !== 'object') return ''
  const record = node as { type?: string; value?: string; children?: unknown[] }
  if (record.type === 'text') return record.value ?? ''
  return (record.children ?? []).map(textOf).join('')
}

function rehypeEnrich() {
  return (tree: unknown) => {
    visit(
      tree as never,
      'element',
      (
        node: HastNode,
        index: number | undefined,
        parent: { tagName?: string; properties?: Record<string, unknown>; children: HastNode[] } | undefined,
      ) => {
        if (!node.tagName) return
        if (node.tagName === 'blockquote') {
          const text = textOf(node).replace(/\s/g, '')
          const ascii = text.replace(/[^\x00-\x7F]/g, '').length
          if (text.length > 24 && ascii / text.length > 0.82) {
            node.properties = node.properties ?? {}
            node.properties.lang = 'en'
          }
        }
        if (node.tagName === 'table' && parent && typeof index === 'number') {
          const className = parent.properties?.className
          const already = Array.isArray(className) && className.includes('table-scroll')
          if (!already) {
            parent.children[index] = {
              type: 'element',
              tagName: 'div',
              properties: { className: ['table-scroll'], tabIndex: 0 },
              children: [node],
            }
          }
        }
      },
    )
  }
}

const CHINESE_ENUM_PREFIX =
  /^(?:（[一二三四五六七八九十百零]+）|\([一二三四五六七八九十0-9]+\)|[一二三四五六七八九十百零]+[、.．])\s*/

function stripChineseEnumPrefix(node: HastNode) {
  const children = Array.isArray(node.children) ? node.children : []
  for (const child of children) {
    if (child.type !== 'text' || typeof child.value !== 'string') continue
    if (!child.value.trim()) continue
    child.value = child.value.replace(CHINESE_ENUM_PREFIX, '')
    return
  }
}

function classifyHeading(title: string): BandKind {
  if (/一句话带走|一句话总结/.test(title)) return 'takeaway'
  if (/延伸观看|Related watching/i.test(title)) return 'watching'
  if (/自测|小练习/.test(title)) return 'quiz'
  if (/面试怎么问|面试怎么说|面试在问什么/.test(title)) return 'interview'
  return 'narrative'
}

/**
 * Split H2 containing a Chinese colon 「：」 (e.g. 「场景：一个『买了却没人用』的 AI 平台」)
 * into a quiet upper short label + crisp lower chapter title inside the same semantic <h2>.
 */
function formatBandHeading(h2: HastNode, fullTitle: string): void {
  const colonIdx = fullTitle.indexOf('：')
  if (colonIdx > 0 && colonIdx <= 12 && colonIdx < fullTitle.length - 1) {
    const kicker = fullTitle.slice(0, colonIdx).trim()
    const main = fullTitle.slice(colonIdx + 1).trim()
    if (kicker && main) {
      h2.properties = { ...(h2.properties ?? {}), className: ['band-title', 'has-kicker'] }
      h2.children = [
        {
          type: 'element',
          tagName: 'span',
          properties: { className: ['band-kicker'] },
          children: [{ type: 'text', value: kicker }],
        },
        {
          type: 'element',
          tagName: 'span',
          properties: { className: ['band-heading-main'] },
          children: [{ type: 'text', value: main }],
        },
      ]
      return
    }
  }
  h2.properties = { ...(h2.properties ?? {}), className: ['band-title'] }
}

function findFirstYoutubeAnchor(node: HastNode): HastNode | null {
  if (node.type === 'element' && node.tagName === 'a') {
    const href = String(node.properties?.href ?? '')
    if (extractYoutubeId(href)) return node
  }
  for (const child of node.children ?? []) {
    const found = findFirstYoutubeAnchor(child)
    if (found) return found
  }
  return null
}

function parseWatchMeta(rawTail: string, rawTitle: string): { title: string; channel: string | null; note: string | null } {
  const cleaned = rawTail.trim().replace(/^[-–—:：]+\s*/, '')
  let channel: string | null = null
  let note: string | null = cleaned || null

  const parenMatch = cleaned.match(/^[（(]([^）)]+)[）)]\s*[：:—–-]?\s*(.*)$/)
  if (parenMatch) {
    channel = parenMatch[1]?.trim() || null
    note = parenMatch[2]?.trim() || null
  } else {
    const colonIdx = cleaned.indexOf('：')
    if (colonIdx > 0 && colonIdx <= 60) {
      channel = cleaned.slice(0, colonIdx).trim() || null
      note = cleaned.slice(colonIdx + 1).trim() || null
    }
  }

  let title = rawTitle.trim()
  if (!channel) {
    const embedded = title.match(/^(.+?)[（(]([^）)]+)[）)]$/)
    if (embedded?.[1] && embedded?.[2]) {
      title = embedded[1].trim()
      channel = embedded[2].trim()
    }
  }

  return { title, channel, note }
}

function transformWatchingBody(nodes: HastNode[]): HastNode[] {
  const out: HastNode[] = []

  for (const node of nodes) {
    if (node.type === 'element' && (node.tagName === 'ul' || node.tagName === 'ol')) {
      const items = (node.children ?? []).filter((c) => c.type === 'element' && c.tagName === 'li')
      const cards: HastNode[] = []
      let allYoutube = items.length > 0

      for (const li of items) {
        const anchor = findFirstYoutubeAnchor(li)
        if (!anchor) {
          allYoutube = false
          break
        }
        const href = String(anchor.properties?.href ?? '')
        const videoId = extractYoutubeId(href)
        if (!videoId) {
          allYoutube = false
          break
        }
        const rawTitle = textOf(anchor).trim()
        const fullText = textOf(li).trim()
        const idx = fullText.indexOf(rawTitle)
        const tail = idx >= 0 ? fullText.slice(idx + rawTitle.length) : ''
        const meta = parseWatchMeta(tail, rawTitle)

        const metaChildren: HastNode[] = [
          {
            type: 'element',
            tagName: 'a',
            properties: {
              className: ['watch-card-title'],
              href,
              target: '_blank',
              rel: 'noopener noreferrer',
            },
            children: [{ type: 'text', value: meta.title }],
          },
        ]
        if (meta.channel) {
          metaChildren.push({
            type: 'element',
            tagName: 'span',
            properties: { className: ['watch-card-channel'] },
            children: [{ type: 'text', value: meta.channel }],
          })
        }
        if (meta.note) {
          metaChildren.push({
            type: 'element',
            tagName: 'span',
            properties: { className: ['watch-card-note'] },
            children: [{ type: 'text', value: meta.note }],
          })
        }

        cards.push({
          type: 'element',
          tagName: 'article',
          properties: {
            className: ['watch-card'],
            'data-yt-card': '',
            'data-yt-id': videoId,
            'data-yt-title': meta.title,
            'data-yt-url': href,
          },
          children: [
            {
              type: 'element',
              tagName: 'div',
              properties: { className: ['yt-stage'], 'data-yt-stage': '' },
              children: [
                {
                  type: 'element',
                  tagName: 'img',
                  properties: {
                    src: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                    alt: meta.title,
                    loading: 'lazy',
                    decoding: 'async',
                    className: ['yt-thumb-img'],
                  },
                  children: [],
                },
                {
                  type: 'element',
                  tagName: 'button',
                  properties: {
                    type: 'button',
                    className: ['yt-play-btn'],
                    'data-yt-play': '',
                    'aria-label': `播放 ${meta.title}`,
                  },
                  children: [
                    {
                      type: 'element',
                      tagName: 'svg',
                      properties: {
                        width: '18',
                        height: '18',
                        viewBox: '0 0 24 24',
                        fill: 'currentColor',
                        'aria-hidden': 'true',
                        className: ['yt-play-icon'],
                      },
                      children: [
                        {
                          type: 'element',
                          tagName: 'polygon',
                          properties: { points: '7 4 20 12 7 20 7 4' },
                          children: [],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              type: 'element',
              tagName: 'div',
              properties: {
                className: ['yt-stage-controls'],
                'data-yt-controls': '',
                hidden: true,
              },
              children: [
                {
                  type: 'element',
                  tagName: 'button',
                  properties: {
                    type: 'button',
                    className: ['yt-ctrl-btn'],
                    'data-yt-pip': '',
                    'aria-label': '悬浮小窗',
                  },
                  children: [{ type: 'text', value: '小窗' }],
                },
                {
                  type: 'element',
                  tagName: 'button',
                  properties: {
                    type: 'button',
                    className: ['yt-ctrl-btn'],
                    'data-yt-close': '',
                    'aria-label': '关闭播放',
                  },
                  children: [{ type: 'text', value: '关闭' }],
                },
              ],
            },
            {
              type: 'element',
              tagName: 'div',
              properties: { className: ['watch-card-meta'] },
              children: metaChildren,
            },
          ],
        })
      }

      if (allYoutube && cards.length > 0) {
        out.push({
          type: 'element',
          tagName: 'div',
          properties: { className: ['watch-grid'] },
          children: cards,
        })
        continue
      }
    }
    out.push(node)
  }

  return out
}

function makeBandSection(kind: BandKind, headNodes: HastNode[], bodyNodes: HastNode[], extraClass?: string): HastNode {
  const classes = ['lesson-band']
  if (extraClass) classes.push(extraClass)
  const finalBody = kind === 'watching' ? transformWatchingBody(bodyNodes) : bodyNodes
  const isTinted = kind === 'takeaway' || kind === 'interview' || kind === 'quiz'

  const innerChildren: HastNode[] = []
  if (headNodes.length > 0) {
    innerChildren.push({
      type: 'element',
      tagName: 'div',
      properties: { className: ['lesson-band-head'] },
      children: headNodes,
    })
  }
  innerChildren.push({
    type: 'element',
    tagName: 'div',
    properties: { className: ['lesson-band-body'] },
    children: finalBody,
  })

  const sectionChildren: HastNode[] = []
  if (isTinted) {
    sectionChildren.push(
      {
        type: 'element',
        tagName: 'span',
        properties: { className: ['arch-crosshair', '-top-[5px]', '-left-[5px]'], ariaHidden: 'true' },
        children: [],
      },
      {
        type: 'element',
        tagName: 'span',
        properties: { className: ['arch-crosshair', '-top-[5px]', '-right-[5px]'], ariaHidden: 'true' },
        children: [],
      },
    )
  }

  sectionChildren.push({
    type: 'element',
    tagName: 'div',
    properties: { className: ['lesson-band-inner'] },
    children: innerChildren,
  })

  return {
    type: 'element',
    tagName: 'section',
    properties: {
      className: classes,
      'data-band-kind': kind,
    },
    children: sectionChildren,
  }
}

function rehypeLessonBands(sectionsOut: SectionHeading[]) {
  return (tree: { children?: HastNode[] }) => {
    const children = tree.children
    if (!children) return

    const introNodes: HastNode[] = []
    const bands: Array<{ kind: BandKind; h2: HastNode; body: HastNode[] }> = []
    let current: { kind: BandKind; h2: HastNode; body: HastNode[] } | null = null

    for (const child of children) {
      if (child.type === 'text' && !child.value?.trim()) continue
      const isHeading = child.type === 'element' && child.tagName === 'h2'
      if (isHeading) {
        stripChineseEnumPrefix(child)
        const props = (child.properties ?? {}) as Record<string, unknown>
        const id = typeof props.id === 'string' ? props.id : ''
        const title = textOf(child).trim()
        const kind = classifyHeading(title)
        if (id && title) {
          sectionsOut.push({ id, title, kind })
        }
        formatBandHeading(child, title)
        current = { kind, h2: child, body: [] }
        bands.push(current)
      } else if (current) {
        current.body.push(child)
      } else {
        introNodes.push(child)
      }
    }

    const next: HastNode[] = []
    if (introNodes.length > 0) {
      next.push(makeBandSection('narrative', [], introNodes, 'lesson-band-intro'))
    }
    for (const band of bands) {
      next.push(makeBandSection(band.kind, [band.h2], band.body))
    }

    tree.children = next
  }
}

function rehypeMermaidBlocks() {
  return (tree: unknown) => {
    visit(
      tree as never,
      'element',
      (
        node: HastNode,
        _index: number | undefined,
        parent: { tagName?: string; properties?: Record<string, unknown>; children?: HastNode[] } | undefined,
      ) => {
        if (node.tagName !== 'code' || parent?.tagName !== 'pre') return
        const className = node.properties?.className
        const classes = Array.isArray(className)
          ? className.map(String)
          : typeof className === 'string'
            ? className.split(/\s+/)
            : []
        if (!classes.includes('language-mermaid')) return
        parent.properties = { ...(parent.properties ?? {}), className: ['mermaid'] }
        parent.children = node.children
      },
    )
  }
}

function toHtml(markdown: string, ctx: RenderContext, sectionsOut?: SectionHeading[]): string {
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath, { singleDollarTextMath: true })
    .use(remarkRewriteLinks, ctx)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSlug)
    .use(rehypeEnrich)
    .use(rehypeKatex, { throwOnError: true, strict: 'ignore', output: 'html' })
    .use(rehypeMermaidBlocks)

  if (sectionsOut) {
    processor.use(rehypeLessonBands, sectionsOut)
  }

  const file = processor.use(rehypeStringify, { allowDangerousHtml: true }).processSync(markdown)
  return String(file)
}

function stripDangerous(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<iframe\b[^>]*\/>/gi, '')
    .replace(/<(object|embed)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
}

export function renderMarkdown(
  source: string,
  ctx: RenderContext,
): { html: string; sections: SectionHeading[]; hasQuizAnswer: boolean } {
  const normalized = normalizeMath(source)
  const blocks: string[] = []
  let hasQuizAnswer = false

  const withPlaceholders = normalized.replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, (full) => {
    const matched = full.match(/<summary>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>\s*$/i)
    if (!matched) return full
    const summary = (matched[1] ?? '').trim()
    const inner = (matched[2] ?? '').trim()
    const innerHtml = toHtml(inner, ctx)
    if (/参考答案/.test(summary)) hasQuizAnswer = true
    blocks.push(`<details class="quiz-answer"><summary>${escapeHtml(summary)}</summary>${innerHtml}</details>`)
    return `\n\n%%DETAILS_${blocks.length - 1}%%\n\n`
  })

  const sections: SectionHeading[] = []
  let html = toHtml(withPlaceholders, ctx, sections)
  html = html.replace(/<p>\s*%%DETAILS_(\d+)%%\s*<\/p>/g, (_, index: string) => blocks[Number(index)] ?? '')
  if (html.includes('%%DETAILS_')) {
    throw new Error('Failed to place a <details> block while rendering markdown')
  }
  return { html: stripDangerous(html), sections, hasQuizAnswer }
}
