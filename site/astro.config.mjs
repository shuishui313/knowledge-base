import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
import sitemap from '@astrojs/sitemap'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  site: 'https://shuishui313.github.io',
  base: '/knowledge-base',
  trailingSlash: 'always',
  redirects: {
    '/glossary/': '/knowledge-base/ai/',
  },
  integrations: [react(), sitemap()],
  build: {
    format: 'directory',
  },
  vite: {
    plugins: [tailwindcss()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      fs: {
        allow: ['..'],
      },
    },
  },
})
