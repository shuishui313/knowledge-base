import { useEffect, useState } from 'react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'

interface Props {
  videoCount: number
  promptCount: number
  articleCount: number
}

type FilterValue = 'all' | 'video' | 'article' | 'prompt'

export default function NotesFilterGlassTabs({ videoCount, promptCount, articleCount }: Props) {
  const [selected, setSelected] = useState<FilterValue>('all')
  const [lang, setLang] = useState<'zh' | 'en'>('zh')

  useEffect(() => {
    const syncLang = () => {
      setLang(document.documentElement.dataset.uiLang === 'en' ? 'en' : 'zh')
    }
    syncLang()
    window.addEventListener('kb:langchange', syncLang)
    return () => window.removeEventListener('kb:langchange', syncLang)
  }, [])

  const handleSelect = (next: string) => {
    const value = (next === 'video' || next === 'article' || next === 'prompt' ? next : 'all') as FilterValue
    setSelected(value)
    window.dispatchEvent(new CustomEvent('kb:notesfilter', { detail: { filter: value } }))
  }

  const options = [
    {
      value: 'all',
      label: lang === 'en' ? 'All' : '全部',
    },
    {
      value: 'video',
      label: lang === 'en' ? `Videos ${videoCount}` : `视频笔记 ${videoCount}`,
    },
    {
      value: 'article',
      label:
        articleCount > 0
          ? lang === 'en'
            ? `Articles ${articleCount}`
            : `文章随记 ${articleCount}`
          : lang === 'en'
            ? 'Articles'
            : '文章随记',
    },
    {
      value: 'prompt',
      label: lang === 'en' ? `Prompts ${promptCount}` : `Prompt ${promptCount}`,
    },
  ]

  return (
    <div data-glass-host>
      <GlassTabs
        aria-label={lang === 'en' ? 'Filter notes' : '笔记分类筛选'}
        size="sm"
        value={selected}
        onValueChange={handleSelect}
        highlightClassName="bg-[var(--surface-elevated)]"
        className="kb-glass-tabs"
        options={options}
      />
    </div>
  )
}
