export type TrackId = 'fde' | 'ai' | 'algorithms'
export type ModuleId = TrackId | 'notes'
export type NoteSubType = 'video' | 'article' | 'prompt'

export const REPO = 'shuishui313/knowledge-base'
export const SITE_ORIGIN = 'https://shuishui313.github.io'
export const SITE_NAME = 'Knowledge Base'
export const BRAND_OWNER = 'shuishui'
export const BRAND_MODULE = 'Knowledge'

/**
 * Future personal resume root URL (`https://shuishui313.github.io/`).
 * Keep empty until the root resume site launches so the brand root stays inside Knowledge Base.
 */
export const MAIN_SITE_ORIGIN = ''

export function sitePath(pathname: string): string {
  const raw = import.meta.env.BASE_URL || '/knowledge-base/'
  const base = raw.endsWith('/') ? raw : `${raw}/`
  const clean = pathname.replace(/^\/+|\/+$/g, '')
  return clean ? `${base}${clean}/` : base
}

export function mainSitePath(): string {
  return MAIN_SITE_ORIGIN || sitePath('/')
}

export function githubBlob(repoPath: string): string {
  const encoded = repoPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `https://github.com/${REPO}/blob/main/${encoded}`
}

export function absoluteUrl(pathname: string): string {
  return new URL(sitePath(pathname), SITE_ORIGIN).href
}
