import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const { articles, overview } = JSON.parse(readFileSync('.site/data/catalog.json', 'utf8'))
const byName = (part) => {
  const article = articles.find((a) => a.path.includes(part))
  if (!article) throw Error('缺少重点页 ' + part)
  return article
}
const token = byName('04-Token到底是什么')
const entry = articles.find((a) => a.id === overview)
const focus = [
  entry,
  byName('01-AI到底是什么'),
  token,
  byName('03-Embedding是什么'),
  byName('07-上下文和上下文窗口是什么'),
  byName('05-Attention到底是什么'),
  byName('01-MCP到底是什么'),
  byName('04-Coding-Agent是什么'),
  byName('03-AI概念速查表')
]
const views = [
  [320, 680],
  [360, 800],
  [390, 844],
  [430, 932],
  [844, 390],
  [768, 1024],
  [1440, 900]
]

function observe(page) {
  const errors = []
  page.on('pageerror', (e) => errors.push('js ' + e.message))
  page.on('console', (msg) => {
    if (['error', 'warning'].includes(msg.type())) errors.push(msg.type() + ' ' + msg.text())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
  })
  page.on('requestfailed', (r) => errors.push(r.failure().errorText + ' ' + r.url()))
  return errors
}

async function open(page, article, query = '') {
  const response = await page.goto(article.path.slice(1) + query)
  expect(response.status(), article.title).toBe(200)
  // Wait for the article's own restoration and service worker before the
  // next full navigation. The layout can mount before either is ready.
  await page.locator('#app[data-ready] .reader[data-ready][data-article="' + article.id + '"]').waitFor()
  await page.evaluate(async () => {
    if (navigator.serviceWorker) await navigator.serviceWorker.ready
  })
}

async function checkPage(page, article, size) {
  const issues = await page.evaluate(
    ({ title, size }) => {
      const issues = []
      const doc = document.documentElement
      const prose = document.querySelector('.prose')
      const h1 = prose.querySelector('h1')
      if (!h1?.textContent.includes(title)) issues.push('标题不匹配')
      if (parseFloat(getComputedStyle(prose).fontSize) !== size) issues.push('正文字号错误')
      if (doc.scrollWidth > doc.clientWidth || doc.clientWidth > innerWidth)
        issues.push('页面溢出 ' + [doc.scrollWidth, doc.clientWidth, innerWidth])
      const content = prose.getBoundingClientRect()
      if (content.width > 800 || content.left < 15 || content.right > innerWidth - 15)
        issues.push('正文边距或栏宽异常')
      for (const el of prose.querySelectorAll('pre,.table-scroll')) {
        if (
          el.scrollWidth > el.clientWidth &&
          !['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
        )
          issues.push('局部无法滚动')
      }
      for (const el of document.querySelectorAll(
        '.mast button,.mast .brand,.turns>*,.lesson-end button,.eyebrow button'
      )) {
        const r = el.getBoundingClientRect()
        if (
          el.matches('.reader-mast .site-search') &&
          !matchMedia('(min-width: 768px) and (min-width: 48rem)').matches
        ) {
          if (r.width || r.height) issues.push('手机阅读页重复显示搜索')
          continue
        }
        if (r.width < 44 || r.height < 44)
          issues.push(el.outerHTML.slice(0, 100) + ' ' + '触控目标 ' + [r.width, r.height])
        if (
          el.closest('.mast,.turns') &&
          !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
        )
          issues.push('遮挡 ' + el.outerHTML.slice(0, 100))
      }
      return issues
    },
    { title: article.title, size }
  )
  expect(issues, article.path).toEqual([])
}

test('360px 逐篇检查生产页、控制台、控件命中、局部滚动和每一张配图', async ({ page }) => {
  test.setTimeout(180000)
  await page.setViewportSize({ width: 360, height: 800 })
  const errors = observe(page)
  const images = new Set()
  for (const a of articles) {
    await open(page, a)
    await checkPage(page, a, 17)
    const list = page.locator('.prose img')
    for (const item of await list.all()) {
      await item.scrollIntoViewIfNeeded()
      await expect(item).toHaveJSProperty('complete', true)
      await expect
        .poll(() => item.evaluate((img) => img.naturalWidth), { message: a.path })
        .toBeGreaterThan(0)
      await item.evaluate((img) => img.decode())
      const image = await item.evaluate((img) => ({
        source: img.getAttribute('src'),
        alt: img.alt,
        actual: [img.naturalWidth, img.naturalHeight],
        reserved: [Number(img.getAttribute('width')), Number(img.getAttribute('height'))],
        ratio: img.width / img.height
      }))
      expect(image.alt, a.path).toBeTruthy()
      expect(image.actual, image.source).toEqual(image.reserved)
      expect(image.actual[0], image.source).toBeGreaterThan(0)
      expect(image.ratio, image.source).toBeCloseTo(image.actual[0] / image.actual[1], 1)
      images.add(decodeURI(image.source))
    }
    expect(errors, a.path).toEqual([])
  }
  const dimensions = JSON.parse(readFileSync('.site/data/images.json', 'utf8'))
  expect(images.size).toEqual(Object.keys(dimensions).length)
})

test('九篇代表课在七种尺寸下使用最大字号，正文和末尾操作均可达', async ({ page }) => {
  test.setTimeout(180000)
  const errors = observe(page)
  await open(page, token)
  await page.getByRole('button', { name: '阅读设置' }).tap()
  const enlarge = page.getByRole('button', { name: '增大字号' })
  for (let i = 17; i < 22; i++) await enlarge.tap()
  await expect(enlarge).toBeDisabled()
  await page.getByRole('button', { name: '完成', exact: true }).tap()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  for (const [width, height] of views) {
    await page.setViewportSize({ width, height })
    for (const a of focus) {
      await open(page, a, '?start=1')
      await checkPage(page, a, 22)
      const button = page.locator('.lesson-end .primary')
      await button.scrollIntoViewIfNeeded()
      await button.tap({ trial: true, timeout: 3500 })
      expect(errors, a.path).toEqual([])
    }
  }
})

test('从总览进入兴趣路线后，续读卡片应回到新课程', async ({ page }) => {
  await open(page, entry)
  await page.locator('.prose a[href*="route=rag"]').first().tap()
  await expect(page.locator('.prose h1')).toContainText('RAG 到底是什么')
  await page.evaluate(() => window.scrollTo(0, 600))
  await expect(page.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', '0')
  await page.goto('./')
  await expect(page.locator('.resume h2')).toContainText('RAG 到底是什么')
  await expect(page.locator('.resume .primary')).toHaveAttribute('href', /route=rag/)
})

test('首次轻触立即前进，不被连击保护拦截', async ({ page }) => {
  await open(page, token, '?route=principle')
  await page.locator('.turns a').filter({ hasText: '下一篇' }).tap()
  await expect(page.locator('.prose h1')).toContainText('预测下一个 Token')
  await expect(page).toHaveURL(/route=principle/)
})
