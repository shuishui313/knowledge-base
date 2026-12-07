import type { APIRoute } from 'astro'
import { allArticleNotes, allLessons, allPrompts, getTrack } from '../lib/content'

export const GET: APIRoute = () => {
  const lessons = allLessons().map((lesson) => {
    const track = getTrack(lesson.track)
    return {
      id: lesson.serial,
      title: lesson.title,
      titleEn: lesson.titleEn,
      module: track.shortName,
      moduleEn: track.nameEn,
      summary: lesson.description,
      href: lesson.href,
    }
  })

  const prompts = allPrompts().map((prompt) => ({
    id: prompt.slug,
    title: prompt.title,
    titleEn: prompt.titleEn,
    module: 'Prompt',
    moduleEn: 'Prompt',
    summary: prompt.summary,
    href: prompt.href,
  }))

  const articles = allArticleNotes().map((article) => ({
    id: article.id,
    title: article.title,
    titleEn: null,
    module: '随记',
    moduleEn: 'Note',
    summary: article.summary,
    href: article.href,
  }))

  return new Response(JSON.stringify([...lessons, ...prompts, ...articles]), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  })
}
