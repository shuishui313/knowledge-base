import { useEffect, useState } from 'react'
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover'

export interface TocSection {
  id: string
  title: string
}

interface Props {
  sections: TocSection[]
}

export default function TocGlassPopover({ sections }: Props) {
  const [open, setOpen] = useState(false)
  const [lang, setLang] = useState<'zh' | 'en'>('zh')
  const [activeId, setActiveId] = useState<string>(sections[0]?.id ?? '')

  useEffect(() => {
    const syncLang = () => {
      setLang(document.documentElement.dataset.uiLang === 'en' ? 'en' : 'zh')
    }
    syncLang()
    window.addEventListener('kb:langchange', syncLang)
    return () => window.removeEventListener('kb:langchange', syncLang)
  }, [])

  useEffect(() => {
    if (sections.length === 0 || typeof IntersectionObserver === 'undefined') return
    const headings = sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el))
    if (!headings.length) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id)
        }
      },
      { rootMargin: '-15% 0px -65% 0px', threshold: 0 },
    )

    for (const h of headings) observer.observe(h)
    return () => observer.disconnect()
  }, [sections])

  if (sections.length === 0) return null

  return (
    <GlassPopover open={open} onOpenChange={setOpen} from="top" tempo="quick">
      <GlassPopoverTrigger className="px-4 text-sm">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="4" y1="12" x2="15" y2="12" />
          <line x1="4" y1="18" x2="18" y2="18" />
        </svg>
        <span>{lang === 'en' ? 'Contents' : '目录'}</span>
      </GlassPopoverTrigger>

      <GlassPopoverContent over="edge" side="bottom" align="end" className="w-72">
        <GlassPopoverTitle>{lang === 'en' ? 'Contents' : '章节目录'}</GlassPopoverTitle>
        <nav aria-label={lang === 'en' ? 'Table of contents' : '本篇目录'} className="max-h-[52vh] overflow-y-auto pr-1">
          <ol className="space-y-1">
            {sections.map((section, idx) => {
              const isCurrent = section.id === activeId
              return (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    aria-current={isCurrent ? 'location' : undefined}
                    onClick={() => {
                      setActiveId(section.id)
                      setOpen(false)
                    }}
                    className={`flex items-baseline gap-2.5 px-2.5 py-1.5 rounded-[var(--radius-sm)] text-sm transition-colors duration-150 ${
                      isCurrent
                        ? 'bg-[var(--surface-mercury)] text-[var(--accent)] font-medium'
                        : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs tabular-nums shrink-0 ${
                        isCurrent ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="truncate">{section.title}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>
        <div className="flex justify-end pt-1">
          <GlassPopoverClose>
            {lang === 'en' ? 'Close' : '关闭'}
          </GlassPopoverClose>
        </div>
      </GlassPopoverContent>
    </GlassPopover>
  )
}
