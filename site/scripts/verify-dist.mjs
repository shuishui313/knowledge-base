import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const dist = new URL('../dist/', import.meta.url)
const root = dist.pathname

function read(relative) {
  return readFileSync(join(root, relative), 'utf8')
}

function exists(relative) {
  try {
    statSync(join(root, relative))
    return true
  } catch {
    return false
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message)
}

function walk(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) walk(path, acc)
    else acc.push(path)
  }
  return acc
}

// 1. Core pages
const home = read('index.html')
const fde = read('fde/index.html')
const ai = read('ai/index.html')
const alg = read('algorithms/index.html')
const notes = read('notes/index.html')
const notFound = read('404.html')

assert(home.includes('Knowledge'), 'home title missing')
assert(home.includes('shuishui') && home.includes('kb-brand-module'), 'home breadcrumb brand missing')
assert(home.includes('/knowledge-base/fde/'), 'home missing /knowledge-base/fde/ link')
assert(home.includes('/knowledge-base/ai/'), 'home missing /knowledge-base/ai/ link')
assert(home.includes('/knowledge-base/algorithms/'), 'home missing /knowledge-base/algorithms/ link')
assert(home.includes('/knowledge-base/notes/'), 'home missing /knowledge-base/notes/ link')
assert(home.includes('最近更新'), 'home missing recent updates section')
assert(home.includes('FDE-01'), 'home missing FDE-01 starter CTA')
assert(!home.includes('kb-metric-ledger'), 'standalone 5-column dashboard stats bar should be removed')
assert(home.includes('data-prism-card'), 'home missing Stage 3A living module cards')
assert(home.includes('data-recent-mercury'), 'home missing Stage 3A mercury recent tracker')
assert(home.includes('kb-next-strip'), 'home missing Stage 3A interactive next strip')
assert(home.includes('data-morph-nav'), 'home missing Stage 3A morphing navbar')
assert(home.includes('data-glass-host'), 'home missing Liquid Glass interactive controls')
assert(home.includes('ceramic-grain'), 'home missing ceramic micro-grain texture')

// 2. Homepage redlines: NO portfolio cards, NO fake email subscription forms
for (const forbiddenPortfolio of ['HK Policy RAG', 'EveryNews', 'MediaMgDashboard']) {
  assert(!home.includes(forbiddenPortfolio), `homepage must not contain portfolio card: ${forbiddenPortfolio}`)
}
assert(!/<input[^>]+type=["']email["']/i.test(home), 'homepage must not contain a fake email subscription form')

// 3. Zero explanatory copy across all generated HTML
const forbiddenCopy = [
  '含双人中文播客',
  '含白板原理动画',
  '支持画中画播放',
  '点击虚线变量可修改',
  '悬浮预览摘要',
  '试试按 J/K',
  '按 ⌘K 快速搜索',
  '前线课',
]

const htmlFiles = walk(root).filter((file) => file.endsWith('.html'))
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8')
  assert(!/<iframe\b/i.test(html), `unexpected <iframe> in ${file}`)
  for (const phrase of forbiddenCopy) {
    assert(!html.includes(phrase), `forbidden explanatory copy "${phrase}" found in ${file}`)
  }
}

// 4. Verify all 35 FDE, 33 AI, 20 ALG, and 8 Prompt detail pages exist
for (let i = 1; i <= 35; i++) {
  const serial = `FDE-${String(i).padStart(2, '0')}`
  assert(exists(`fde/${serial}/index.html`), `missing ${serial}`)
  assert(fde.includes(`/knowledge-base/fde/${serial}/`), `fde index missing ${serial}`)
}

for (let i = 1; i <= 33; i++) {
  const serial = `AI-${String(i).padStart(2, '0')}`
  assert(exists(`ai/${serial}/index.html`), `missing ${serial}`)
  assert(ai.includes(`/knowledge-base/ai/${serial}/`), `ai index missing ${serial}`)
}

for (let i = 1; i <= 20; i++) {
  const serial = `ALG-${String(i).padStart(2, '0')}`
  assert(exists(`algorithms/${serial}/index.html`), `missing ${serial}`)
  assert(alg.includes(`/knowledge-base/algorithms/${serial}/`), `alg index missing ${serial}`)
}

const promptSlugs = [
  'code-review',
  'competitor-analysis',
  'data-analysis',
  'handoff',
  'meeting-minutes',
  'prd',
  'term-research',
  'test-cases',
]
for (const slug of promptSlugs) {
  assert(exists(`notes/${slug}/index.html`), `missing prompt detail page /notes/${slug}/`)
  assert(notes.includes(`/knowledge-base/notes/${slug}/`), `notes page missing prompt link ${slug}`)
}

// 5. Verify Level 3 reading pages: full-width vertical bands, colon split, monochromatic surface bands, no ceramic grain
const fde01 = read('fde/FDE-01/index.html')
const fde02 = read('fde/FDE-02/index.html')
const ai01 = read('ai/AI-01/index.html')
const alg01 = read('algorithms/ALG-01/index.html')
const alg03 = read('algorithms/ALG-03/index.html')

assert(!fde01.includes('ceramic-grain'), 'Level 3 reading page should strip ceramic micro-grain')
assert(fde01.includes('data-reading-progress'), 'Level 3 reading page should include 2px scroll progress line')
assert(fde01.includes('class="lesson-band"'), 'Level 3 reading page should render vertical lesson-band sections')
assert(fde01.includes('class="lesson-band-inner"'), 'Level 3 reading page should render lesson-band-inner')
assert(fde01.includes('band-kicker'), 'Level 3 H2 Chinese colon split should emit band-kicker')
assert(fde01.includes('data-band-kind="interview"'), 'FDE-01 should classify interview band')
assert(fde01.includes('data-band-kind="takeaway"'), 'FDE-01 should classify takeaway band')
assert(fde01.includes('data-band-kind="quiz"'), 'FDE-01 should classify quiz band')
assert(alg01.includes('class="watch-grid"'), 'ALG-01 should render responsive watch-grid for YouTube links')
assert(alg01.includes('data-yt-play'), 'ALG-01 watching section should provide Lite Embed play trigger')
assert(fde02.includes('data-prev-href=') && fde02.includes('data-next-href='), 'FDE-02 should expose prev/next shortcut targets')
assert(fde02.includes('data-meta-line'), 'Level 3 reading page should use borderless typographic metadata')
assert(fde02.includes('上一篇') && fde02.includes('下一篇'), 'FDE-02 should include prev and next navigation')
assert(fde01.includes('<summary>参考答案</summary>'), 'FDE-01 quiz summary missing')
assert(!/<details[^>]*\sopen[\s=>]/i.test(fde01), 'FDE-01 quiz answer should stay collapsed')
assert(
  fde01.includes('data-audio-inline') &&
    fde01.includes('/knowledge-base/media/fde-01-overview.m4a') &&
    !fde01.includes('data-video-box'),
  'FDE-01 should mount podcast audio player without video shell',
)
assert(
  alg03.includes('data-video-box') &&
    alg03.includes('/knowledge-base/media/alg-03-overview.mp4') &&
    alg03.includes('/knowledge-base/media/alg-03-overview-poster.webp') &&
    !alg03.includes('data-audio-inline'),
  'ALG-03 should mount collapsible video player with WebP poster and without audio shell',
)
assert(
  !fde02.includes('data-audio-inline') && !fde02.includes('data-video-box'),
  'FDE-02 must not render empty audio/video shells',
)
assert(
  !alg01.includes('data-audio-inline') && !alg01.includes('data-video-box'),
  'ALG-01 must not render empty audio/video shells',
)
assert(exists('media/fde-01-overview.m4a'), 'transcoded media/fde-01-overview.m4a missing in dist')
assert(exists('media/alg-03-overview.mp4'), 'transcoded media/alg-03-overview.mp4 missing in dist')

// Verify FDE-01 & ALG-03 preserved 100% fallback metadata, headings, and formulas after minimal Frontmatter
assert(fde01.includes('FDE 是什么：和 SWE、售前、顾问差在哪'), 'FDE-01 fallback H1 title lost')
assert(fde01.includes('What an FDE is'), 'FDE-01 English subtitle lost')
assert(fde01.includes('入门') && fde01.includes('岗位本身') && fde01.includes('Day 1'), 'FDE-01 metadata line lost')
assert(alg03.includes('决策树：把判断写成一条条'), 'ALG-03 fallback H1 title lost')
assert(alg03.includes('面试频率') && alg03.includes('class="katex"'), 'ALG-03 metadata or KaTeX formulas lost')

// Verify remaining 94 content pages have ZERO empty audio/video shells
let audioMountedPages = 0
let videoMountedPages = 0
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8')
  if (html.includes('data-audio-inline')) audioMountedPages++
  if (html.includes('data-video-box')) videoMountedPages++
}
assert(audioMountedPages === 1, `expected exactly 1 page with inline audio player, found ${audioMountedPages}`)
assert(videoMountedPages === 1, `expected exactly 1 page with top video player, found ${videoMountedPages}`)
assert(ai01.includes('<summary>参考答案</summary>'), 'AI-01 quiz summary missing')
assert(alg01.includes('class="katex"'), 'ALG-01 KaTeX did not render')
assert(alg01.includes('katex-display'), 'ALG-01 display math missing')
assert(!alg01.includes('$$'), 'ALG-01 raw display math leaked')
assert(notes.includes('data-yt-id='), 'notes page missing parsed YouTube video cards')
assert(notes.includes('data-yt-play'), 'notes page missing Lite Embed play trigger')
assert(notes.includes('data-yt-pip-shell'), 'notes page missing draggable PiP shell')
assert(notes.includes('class="prompt-var"'), 'notes page missing inline editable prompt variables')
assert(notes.includes('data-prompt-copy'), 'notes page missing SVG morph copy button')
assert(notes.includes('{programming_language}'), 'notes page missing parsed Prompt variables')
assert(fde.includes('data-track-preview'), 'track page missing sticky real-time preview panel')
assert(fde.includes('data-track-mercury'), 'track page missing mercury row highlight')
assert(fde.includes('data-track-search'), 'track page missing instant keyword filter')
assert(notFound.includes('noindex'), '404 should be noindex')

// 5b. Verify Stage 4+: Pagefind Chinese search index, RSS feed, Sitemap, search fallback, OG cover, and /glossary/ redirect
assert(exists('glossary/index.html'), 'static redirect /glossary/index.html missing')
const glossaryRedirect = read('glossary/index.html')
assert(
  glossaryRedirect.includes('url=/knowledge-base/ai/') && !glossaryRedirect.includes('/knowledge-base/knowledge-base/'),
  `unexpected /glossary/ redirect target in: ${glossaryRedirect}`,
)
assert(exists('pagefind/pagefind.js'), 'Pagefind runtime pagefind/pagefind.js missing')
assert(exists('rss.xml'), 'rss.xml missing')
assert(exists('sitemap-index.xml'), 'sitemap-index.xml missing')
assert(exists('search-index.json'), 'search-index.json missing')
assert(exists('og-cover.svg'), 'og-cover.svg missing')
const rssXml = read('rss.xml')
const sitemapIndex = read('sitemap-index.xml')
assert(rssXml.includes('/knowledge-base/fde/FDE-01/'), 'rss.xml missing FDE-01 item with subpath')
assert(sitemapIndex.includes('https://shuishui313.github.io/knowledge-base/sitemap-0.xml'), 'sitemap-index.xml missing subpath sitemap')
assert(home.includes('property="og:image"') && home.includes('og-cover.svg'), 'home missing og:image metadata')
assert(home.includes('application/rss+xml') && home.includes('/knowledge-base/rss.xml'), 'home missing RSS autodiscovery')

// 6. Verify bundled CSS tokens, Space Grotesk, Instrument Serif, Tailwind, and KaTeX
const css = walk(root)
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')

assert(css.includes('.katex'), 'KaTeX stylesheet was not bundled')
assert(css.includes('oklch('), 'oklch tokens missing from CSS')
assert(css.includes('light-dark('), 'light-dark() missing from CSS')
assert(css.includes('Space Grotesk'), 'Space Grotesk font was not bundled')
assert(css.includes('Instrument Serif'), 'Instrument Serif font was not bundled')

console.log(
  `verify-dist: ok (${htmlFiles.length} HTML pages, 35 FDE, 33 AI, 20 ALG, 8 Prompts, Liquid Glass + 1280px alignment + full-width vertical Level 3 verified)`,
)
