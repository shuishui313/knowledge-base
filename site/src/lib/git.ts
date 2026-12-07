import { execFileSync } from 'node:child_process'
import { statSync } from 'node:fs'
import { join, relative } from 'node:path'

export interface GitTimestamps {
  createdAt: string
  updatedAt: string
}

let gitCache: Map<string, GitTimestamps> | null = null

function normalizeRel(repoRoot: string, fullPath: string): string {
  return relative(repoRoot, fullPath).replace(/\\/g, '/')
}

function loadGitMap(repoRoot: string): Map<string, GitTimestamps> {
  if (gitCache) return gitCache
  const map = new Map<string, GitTimestamps>()
  try {
    const out = execFileSync(
      'git',
      ['-c', 'core.quotepath=false', 'log', '--name-only', '--format=COMMIT:%cI', '--', 'notes', 'prompt-templates'],
      { cwd: repoRoot, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
    )
    let currentIso = ''
    for (const rawLine of out.split(/\r?\n/)) {
      const line = rawLine.trim()
      if (!line) continue
      if (line.startsWith('COMMIT:')) {
        currentIso = line.slice('COMMIT:'.length).trim()
        continue
      }
      if (!currentIso) continue
      const existing = map.get(line)
      if (!existing) {
        // git log walks newest -> oldest: first sight is updatedAt, last sight is createdAt
        map.set(line, { createdAt: currentIso, updatedAt: currentIso })
      } else {
        existing.createdAt = currentIso
      }
    }
  } catch {
    // Fallback gracefully to filesystem mtime when git history is unavailable
  }
  gitCache = map
  return map
}

export function getFileTimestamps(repoRoot: string, fullPath: string): GitTimestamps {
  const rel = normalizeRel(repoRoot, fullPath)
  const hit = loadGitMap(repoRoot).get(rel)
  if (hit) return hit
  try {
    const iso = statSync(fullPath).mtime.toISOString()
    return { createdAt: iso, updatedAt: iso }
  } catch {
    const now = new Date(0).toISOString()
    return { createdAt: now, updatedAt: now }
  }
}
