import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseFrontmatter } from './frontmatter'
import { getFileTimestamps } from './git'
import { githubBlob, sitePath } from './paths'
import { renderMarkdown, type SectionHeading } from './render'

export interface PromptVariable {
  name: string
  token: string
  description: string | null
}

export interface PromptTemplateEntry {
  id: string
  slug: string
  filename: string
  title: string
  titleEn: string | null
  summary: string
  summaryEn: string | null
  audience: string | null
  audienceEn: string | null
  tags: string[]
  variables: PromptVariable[]
  copyTemplate: string
  html: string
  sections: SectionHeading[]
  href: string
  githubUrl: string
  date: string | null
  updatedAt: string
  lang: 'zh' | 'en'
}

interface PromptIndexRow {
  title: string
  summary: string
  audience: string
  filename: string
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

function parsePromptIndex(markdown: string): Map<string, PromptIndexRow> {
  const map = new Map<string, PromptIndexRow>()
  const lines = markdown.split(/\r?\n/).map((line) => line.trim())
  const start = lines.findIndex((line) => line.startsWith('|') && line.endsWith('|'))
  if (start < 0) return map
  const headers = splitRow(lines[start] ?? '')

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i] ?? ''
    if (!line.startsWith('|')) break
    const cells = splitRow(line)
    if (isSeparator(cells)) continue
    const col = (names: string[]) => {
      for (const name of names) {
        const idx = headers.indexOf(name)
        if (idx >= 0) return (cells[idx] ?? '').trim()
      }
      return ''
    }
    const fileCell = col(['文件', 'File'])
    const match = fileCell.match(/\[[^\]]+\]\(([^()\s]+\.md)\)/)
    const filename = match?.[1]?.split('/').pop()
    if (!filename) continue
    map.set(filename, {
      title: col(['模板', 'Template']),
      summary: col(['场景', 'Use']),
      audience: col(['适用对象', 'For']),
      filename,
    })
  }
  return map
}

function extractVariables(body: string): { variables: PromptVariable[]; copyTemplate: string } {
  const varSectionMatch = body.match(/\n##\s+Variables\s*\n([\s\S]*)$/i)
  const descMap = new Map<string, string>()

  if (varSectionMatch?.[1]) {
    for (const line of varSectionMatch[1].split(/\r?\n/)) {
      const m = line.match(/^\s*[-*]\s*`?\{\{?([a-zA-Z0-9_]+)\}?\}`?\s*[：:]\s*(.+)$/)
      if (m?.[1] && m?.[2]) {
        descMap.set(m[1], m[2].trim())
      }
    }
  }

  const copyTemplate = varSectionMatch ? body.slice(0, varSectionMatch.index).trim() : body.trim()
  const orderedNames: string[] = []
  const tokenMap = new Map<string, string>()
  for (const match of copyTemplate.matchAll(/(\{\{?([a-zA-Z0-9_]+)\}?\})/g)) {
    const rawToken = match[1]
    const name = match[2]
    if (!name || !rawToken || tokenMap.has(name)) continue
    tokenMap.set(name, rawToken)
    orderedNames.push(name)
  }

  const variables: PromptVariable[] = orderedNames.map((name) => ({
    name,
    token: tokenMap.get(name) ?? `{${name}}`,
    description: descMap.get(name) ?? null,
  }))

  return { variables, copyTemplate }
}

function extractHeadingTitle(body: string): string | null {
  const match = body.match(/^#\s+(.+)$/m)
  const heading = match?.[1]?.trim()
  if (!heading) return null
  // Variant templates (handoff.md, term-research.md) open directly with "# Role"
  if (/^role$/i.test(heading)) return null
  return heading
}

function stripLeadingTitle(body: string, title: string | null): string {
  if (!title) return body.trim()
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  let idx = 0
  while (idx < lines.length && lines[idx]?.trim() === '') idx++
  if (lines[idx]?.trim() === `# ${title}`) {
    idx++
    while (idx < lines.length && lines[idx]?.trim() === '') idx++
    return lines.slice(idx).join('\n').trim()
  }
  return body.trim()
}

export function loadPromptTemplates(repoRoot: string): PromptTemplateEntry[] {
  const dir = join(repoRoot, 'prompt-templates')
  if (!existsSync(dir)) return []

  const zhIndex = existsSync(join(dir, 'README.md')) ? parsePromptIndex(readText(join(dir, 'README.md'))) : new Map()
  const enIndex = existsSync(join(dir, 'README.en.md'))
    ? parsePromptIndex(readText(join(dir, 'README.en.md')))
    : new Map()

  const filesOnDisk = readdirSync(dir)
    .filter((file) => file.endsWith('.md') && !/^README(\.[a-z]+)?\.md$/i.test(file))
    .sort()

  // Preserve curated README order first, then append any newly added unindexed templates
  const orderedFiles = [
    ...[...zhIndex.keys()].filter((file) => filesOnDisk.includes(file)),
    ...filesOnDisk.filter((file) => !zhIndex.has(file)),
  ]

  const entries: PromptTemplateEntry[] = []

  for (const filename of orderedFiles) {
    const fullPath = join(dir, filename)
    const raw = readText(fullPath)
    const { data: fm, content } = parseFrontmatter(raw)
    if (fm.draft) continue

    const slug = fm.id ?? filename.replace(/\.md$/i, '')
    const zhRow = zhIndex.get(filename)
    const enRow = enIndex.get(filename)
    const h1 = extractHeadingTitle(content)
    const title = fm.title ?? zhRow?.title ?? h1 ?? slug
    const titleEn = enRow?.title ?? null
    const bodyWithoutTitle = stripLeadingTitle(content, h1)
    const { variables, copyTemplate } = extractVariables(bodyWithoutTitle)
    // Variant templates (handoff.md, term-research.md) use `# Role` / `# Task`; normalize to `##` for Swiss Grid Bands
    const bandReadyBody = bodyWithoutTitle.replace(/^#\s+/gm, '## ')
    const rendered = renderMarkdown(bandReadyBody, { module: 'notes', sourceDir: 'prompt-templates' })
    const timestamps = getFileTimestamps(repoRoot, fullPath)
    const audience = zhRow?.audience || null
    const tags = fm.tags.length > 0 ? fm.tags : audience ? audience.split(/\s*\/\s*/).filter(Boolean) : []

    entries.push({
      id: slug,
      slug,
      filename,
      title,
      titleEn,
      summary: fm.summary ?? zhRow?.summary ?? title,
      summaryEn: enRow?.summary ?? null,
      audience,
      audienceEn: enRow?.audience ?? null,
      tags,
      variables,
      copyTemplate,
      html: rendered.html,
      sections: rendered.sections,
      href: sitePath(`/notes/${slug}`),
      githubUrl: githubBlob(`prompt-templates/${filename}`),
      date: fm.date ?? timestamps.createdAt.slice(0, 10),
      updatedAt: fm.updated ?? timestamps.updatedAt,
      lang: fm.lang ?? 'zh',
    })
  }

  return entries
}
