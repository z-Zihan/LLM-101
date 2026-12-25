import { defineConfig } from 'vitepress'
import { execFileSync } from 'node:child_process'
import { relative } from 'node:path'
import { base, origin } from '../site/env.mjs'
import markdown, { slugify } from '../site/markdown.mjs'

// Regenerate through the same validated pipeline on local edits. Keep the
// HTTP server open so concurrent page reloads never race a server restart.
let refreshReader
function watchSources() {
  return {
    name: 'course-sources',
    apply: 'serve',
    configureServer(server) {
      let timer
      server.watcher.add([
        'docs',
        'history',
        'assets/diagrams',
        'README.md',
        '知识网络.yml',
        '术语表.md',
        '真实问题库.yml'
      ])
      server.watcher.on('all', (_, file) => {
        if (
          !/^(?:(?:docs|history|assets\/diagrams)\/|(?:README|术语表)\.md$|(?:知识网络|真实问题库)\.yml$)/.test(
            relative(process.cwd(), file)
          )
        )
          return
        clearTimeout(timer)
        timer = setTimeout(() => {
          try {
            execFileSync(process.execPath, ['site/content.mjs'], { stdio: 'inherit' })
            refreshReader?.()
            server.moduleGraph.invalidateAll()
            server.ws.send({ type: 'full-reload' })
          } catch (error) {
            server.config.logger.error(error.message)
          }
        }, 250)
      })
      server.httpServer?.once('close', () => clearTimeout(timer))
    }
  }
}

export default defineConfig({
  base,
  srcDir: '.site',
  lang: 'zh-CN',
  title: 'LLM-101',
  description: '从零开始学习 AI 与大语言模型，按主线阅读，随时探索专题和真实问题。',
  appearance: false,
  cleanUrls: false,
  scrollOffset: 76,
  router: { prefetchLinks: false },
  vite: {
    plugins: [watchSources()],
    optimizeDeps: { include: ['lucide-vue-next', 'photoswipe'] },
    // The source watcher emits exactly one reload after generation is complete.
    server: { watch: { ignored: ['**/.site/**/*.md', '**/.site/data/*.json'] } }
  },
  markdown: {
    cache: false,
    config(md) {
      refreshReader = markdown(md)
    },
    anchor: { slugify },
    toc: { slugify },
    headers: { slugify, level: [2, 3] },
    codeCopyButtonTitle: '复制代码'
  },
  head: [
    ['meta', { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }],
    ...(process.env.NODE_ENV === 'production'
      ? [
          ['link', { rel: 'manifest', href: base + 'manifest.webmanifest' }],
          ['link', { rel: 'icon', href: base + 'icon-192.png' }],
          ['link', { rel: 'apple-touch-icon', href: base + 'apple-touch-icon.png' }]
        ]
      : []),
    ['meta', { name: 'theme-color', content: '#315BEB' }],
    [
      'script',
      {},
      `(()=>{let p;try{p=JSON.parse(localStorage.getItem('llm101:v2:prefs'))}catch{}const el=document.documentElement;el.classList.toggle('dark',p?.theme==='dark'||(p?.theme!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches));if(p?.size>=16&&p?.size<=22)el.style.setProperty('--reading-size',p.size/16+'rem');if([1.6,1.8,2].includes(p?.leading))el.style.setProperty('--leading',p.leading);history.scrollRestoration='manual'})()`
    ]
  ],
  transformHead({ pageData }) {
    const url =
      origin + base + pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '.html')
    if (pageData.isNotFound) return [['meta', { name: 'robots', content: 'noindex' }]]
    return [
      ['meta', { property: 'og:title', content: pageData.title || 'LLM-101' }],
      ['meta', { property: 'og:description', content: pageData.description }],
      [
        'meta',
        { property: 'og:type', content: pageData.frontmatter.kind === 'reader' ? 'article' : 'website' }
      ],
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:image', content: origin + base + 'icon-512.png' }]
    ]
  }
})
