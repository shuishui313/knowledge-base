import { useEffect, useState } from 'react'
import { GlassButton } from '@/components/liquid-glass/glass-button'

interface Props {
  defaultHref: string
  defaultSerial: string
}

interface LastReadRecord {
  id: string
  title: string
  href: string
}

const LAST_READ_KEY = 'kb:v2:last-read'

export default function HeroGlassCta({ defaultHref, defaultSerial }: Props) {
  const [href, setHref] = useState(defaultHref)
  const [record, setRecord] = useState<LastReadRecord | null>(null)
  const [lang, setLang] = useState<'zh' | 'en'>('zh')

  useEffect(() => {
    const readMemory = () => {
      try {
        const raw = localStorage.getItem(LAST_READ_KEY)
        if (!raw) return
        const parsed = JSON.parse(raw) as LastReadRecord
        if (parsed?.href && parsed?.id) {
          setRecord(parsed)
          setHref(parsed.href)
        }
      } catch {}
    }

    const syncLang = () => {
      setLang(document.documentElement.dataset.uiLang === 'en' ? 'en' : 'zh')
    }

    readMemory()
    syncLang()
    window.addEventListener('kb:langchange', syncLang)
    return () => window.removeEventListener('kb:langchange', syncLang)
  }, [])

  const label = record
    ? lang === 'en'
      ? `Continue ${record.id}`
      : `继续阅读 ${record.id}`
    : lang === 'en'
      ? `Start ${defaultSerial}`
      : `从 ${defaultSerial} 开始`

  const subtitle = record?.title ?? ''

  return (
    <div className="flex flex-col items-start sm:items-end gap-2">
      <GlassButton
        asChild
        size="lg"
        material="tinted"
        tempo="quick"
        className="kb-hero-glass-cta"
        icon={
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
          </svg>
        }
      >
        <a href={href} data-continue-cta>
          <span data-cta-label>{label}</span>
        </a>
      </GlassButton>
      {subtitle && (
        <span className="text-xs text-[var(--ink-muted)] max-w-[26ch] truncate sm:text-right">
          {subtitle}
        </span>
      )}
    </div>
  )
}
