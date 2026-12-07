import rss from '@astrojs/rss'
import type { APIContext } from 'astro'
import { allArticleNotes, allLessons, allPrompts, getTrack } from '../lib/content'
import { SITE_NAME, SITE_ORIGIN } from '../lib/paths'

export function GET(context: APIContext) {
  const items = [
    ...allLessons().map((lesson) => {
      const track = getTrack(lesson.track)
      return {
        title: `${lesson.serial} ${lesson.title}`,
        description: lesson.description,
        link: lesson.href,
        pubDate: new Date(lesson.date || lesson.updatedAt),
        categories: [track.shortName, ...(lesson.theme ? [lesson.theme] : [])],
      }
    }),
    ...allPrompts().map((prompt) => ({
      title: `Prompt · ${prompt.title}`,
      description: prompt.summary,
      link: prompt.href,
      pubDate: new Date(prompt.date || prompt.updatedAt),
      categories: ['Prompt'],
    })),
    ...allArticleNotes().map((article) => ({
      title: article.title,
      description: article.summary,
      link: article.href,
      pubDate: new Date(article.date || article.updatedAt),
      categories: ['随记', ...article.tags],
    })),
  ].sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime())

  return rss({
    title: SITE_NAME,
    description: 'FDE 短课、AI 科普、AI 算法与工程笔记。',
    site: context.site ?? SITE_ORIGIN,
    items,
    customData: '<language>zh-hans</language>',
  })
}
