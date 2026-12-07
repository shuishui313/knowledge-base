import { useEffect, useState } from 'react'
import { navigate } from 'astro:transitions/client'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'

export interface NavTabItem {
  id: string
  label: string
  labelEn: string
  href: string
}

interface Props {
  items: NavTabItem[]
  current: string
}

export default function NavGlassTabs({ items, current }: Props) {
  const [selected, setSelected] = useState(current)
  const [lang, setLang] = useState<'zh' | 'en'>('zh')

  useEffect(() => {
    const syncLang = () => {
      const next = document.documentElement.dataset.uiLang === 'en' ? 'en' : 'zh'
      setLang(next)
    }
    syncLang()
    window.addEventListener('kb:langchange', syncLang)
    return () => window.removeEventListener('kb:langchange', syncLang)
  }, [])

  const handleSelect = (nextId: string) => {
    setSelected(nextId)
    const target = items.find((item) => item.id === nextId)
    if (!target) return
    if (window.location.pathname === target.href) return
    // Let the glass lens start gliding briefly before navigating
    window.setTimeout(() => {
      void navigate(target.href)
    }, 90)
  }

  return (
    <GlassTabs
      aria-label={lang === 'en' ? 'Primary navigation' : '主导航'}
      size="sm"
      value={selected}
      onValueChange={handleSelect}
      highlightClassName="bg-[var(--surface-elevated)]"
      className="kb-glass-tabs"
      options={items.map((item) => ({
        value: item.id,
        label: lang === 'en' ? item.labelEn : item.label,
      }))}
    />
  )
}
