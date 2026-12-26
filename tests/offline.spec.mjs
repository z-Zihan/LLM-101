import { test as baseTest, expect } from '@playwright/test'
import { createServer } from 'node:http'
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { serve } from '../site/preview.mjs'
import { base } from '../site/env.mjs'
import { writeWorker } from '../site/pwa.mjs'

const source = resolve('.vitepress/dist')
const token = 'docs/02-聊天Token与上下文/04-Token到底是什么.html'
const embedding = 'docs/08-RAG与知识库/03-Embedding是什么.html'

// Use a separate real origin for each test. Disconnect its sockets, including
// requests from the Service Worker itself, without mocking any success response.
const test = baseTest.extend({
  site: async ({}, use) => {
    const site = { root: source, down: false, interrupt: false }
    const server = createServer((req, res) => {
      if (site.down) return req.socket.destroy()
      if (site.interrupt && req.url.includes('bpe-vocab-tradeoff.svg')) {
        return res.writeHead(503).end('offline test')
      }
      serve(req, res, site.root)
    })
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    site.url = 'http://127.0.0.1:' + server.address().port + base
    try {
      await use(site)
    } finally {
      server.closeAllConnections()
      server.close()
      if (site.root !== source) rmSync(site.root, { recursive: true, force: true })
    }
  }
})

async function start(page, site) {
  await page.goto(site.url + token)
  await expect(page.locator('#app[data-ready]')).toBeAttached()
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), { timeout: 15000 })
    .toBe(site.url + 'sw.js')
  const manifest = await (await page.request.get(site.url + 'manifest.webmanifest')).json()
  expect(manifest.scope).toBe(base)
  expect(manifest.start_url).toBe(base)
  expect(manifest.icons.map((item) => item.sizes)).toEqual(['192x192', '512x512'])
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope)).toBe(site.url)
}
const saveButton = (page) => page.getByRole('button', { name: '保存离线', exact: true })
const removeButton = (page) => page.getByRole('button', { name: /移除离线/ })
async function verifyImages(page) {
  const images = page.locator('.prose img')
  await expect(images).toHaveCount(2)
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded()
    await expect.poll(() => image.evaluate((el) => el.naturalWidth)).toBeGreaterThan(200)
  }
  await images.first().click()
  await expect(page.locator('.pswp__img:not(.pswp__img--placeholder)')).toBeVisible()
  await page.getByRole('button', { name: '关闭图片' }).click()
  await expect(page.locator('.pswp')).toHaveCount(0)
}

test('主动保存带图文章，断开源站，重新从首页进入已保存页，恢复联网后移除', async ({
  context,
  page,
  site,
  browserName
}) => {
  await start(page, site)
  await saveButton(page).click()
  await expect(removeButton(page)).toBeVisible()
  await page.close()
  site.down = true
  // WebKit's Playwright offline emulation also intercepts locally served
  // navigations, so rely on the physically disconnected server there.
  if (browserName === 'chromium') await context.setOffline(true)
  const cold = await context.newPage()
  await cold.goto(site.url)
  await expect(cold.locator('#app[data-ready]')).toBeAttached()
  await cold.locator('nav.bottom-nav').getByText('我的', { exact: true }).click()
  await cold.locator('#offline a').filter({ hasText: '中国的首都是北京' }).click()
  await expect.poll(() => decodeURI(cold.url())).toContain(site.url + token)
  await expect(removeButton(cold)).toBeVisible()
  await verifyImages(cold)
  await cold.reload()
  await expect(removeButton(cold)).toBeVisible()
  await cold.locator('.prose .term-hint').first().click()
  await expect(cold.locator('dialog h3')).toBeVisible()
  await cold.keyboard.press('Escape')
  await expect(cold.locator('dialog')).not.toBeVisible()
  await cold.goto(site.url + embedding)
  await expect(cold.getByRole('heading', { name: /离线/ })).toBeVisible()
  await expect(cold.getByRole('link', { name: /查看已保存/ })).toBeVisible()
  site.down = false
  if (browserName === 'chromium') await context.setOffline(false)
  await cold.getByRole('link', { name: '联网后重试' }).click()
  await expect.poll(() => decodeURI(cold.url())).toContain(site.url + embedding)
  await expect(cold.locator('.prose h1')).toContainText('Embedding')
  await cold.goto(site.url + token)
  await expect(removeButton(cold)).toBeVisible()
  cold.once('dialog', (dialog) => dialog.accept())
  await removeButton(cold).click()
  await expect(saveButton(cold)).toBeVisible()
  await cold.goto(site.url + 'me.html')
  await expect(cold.locator('#offline h2 small')).toHaveText('0')
  await expect(cold.locator('#recent a').filter({ hasText: '中国的首都是北京' })).toHaveCount(1)
})

test('保存中断后不得显示成功，重试可用，清空离线和清空进度互不影响', async ({ page, site }) => {
  site.interrupt = true
  await start(page, site)
  await saveButton(page).click()
  await expect(page.locator('.lesson-end [role=alert]')).toContainText('重试')
  await expect(removeButton(page)).toHaveCount(0)
  site.interrupt = false
  await page.getByRole('button', { name: '重试保存离线' }).click()
  await expect(removeButton(page)).toBeVisible()
  await page.goto(site.url + 'me.html')
  await expect(page.locator('#offline h2 small')).toHaveText('1')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: '清空进度' }).click()
  await expect(page.locator('#recent h2 small')).toHaveText('0')
  await expect(page.locator('#offline h2 small')).toHaveText('1')
  await page.locator('#offline a').click()
  await expect(removeButton(page)).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('llm101:v2:last'))).toBeTruthy()
  await page.goto(site.url + 'me.html')
  await expect(page.locator('#offline h2 small')).toHaveText('1')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: '清空离线内容' }).click()
  await expect(page.locator('#offline h2 small')).toHaveText('0')
  await expect(page.locator('#recent h2 small')).toHaveText('1')
})

// Create a second deployable build with a different stylesheet and matching
// HTML and integrity manifest, keeping the previous hashed files available.
function nextBuild() {
  const root = mkdtempSync(resolve(tmpdir(), 'llm101-upgrade-'))
  cpSync(source, root, { recursive: true })
  const file = readdirSync(root + '/assets').find((f) => /^style\..*\.css$/.test(f))
  const next = 'style.nextVersion.css'
  writeFileSync(
    root + '/assets/' + next,
    readFileSync(root + '/assets/' + file, 'utf8') + '\n:root{--updated:2026}'
  )
  for (const name of readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.html'))) {
    const path = resolve(root, name)
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll(file, next))
  }
  writeWorker(root + '/')
  return root
}

test('旧页面在新版本上线后继续翻篇，读者主动更新后位置和已保存课程保留', async ({ page, site }) => {
  await start(page, site)
  await saveButton(page).click()
  await expect(removeButton(page)).toBeVisible()
  site.root = nextBuild()
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  const update = page.getByRole('button', { name: /立即更新/ })
  await expect(update).toBeVisible({ timeout: 15000 })
  const marker = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--updated').trim())
  expect(await marker()).toBe('')
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.locator('nav.turns').getByText('下一篇').click()
  await expect(page.locator('.prose h1')).toContainText('Embedding')
  await page.locator('.prose h2').nth(2).scrollIntoViewIfNeeded()
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(120)
  const before = await page.evaluate(() => scrollY)
  await Promise.all([page.waitForEvent('load'), update.click()])
  await expect.poll(marker).toBe('2026')
  await expect.poll(() => page.evaluate((y) => Math.abs(scrollY - y), before)).toBeLessThan(62)
  site.down = true
  await page.goto(site.url + token)
  await expect(removeButton(page)).toBeVisible()
  await verifyImages(page)
})

test('断网时课程目录可读，未保存课程有可用出口，搜索索引失败可见', async ({ page, site }) => {
  await page.goto(site.url)
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL), { timeout: 15000 })
    .toBe(site.url + 'sw.js')
  const requests = await page.evaluate(async () => {
    const names = await caches.keys()
    const files = []
    for (const name of names) {
      files.push(...(await (await caches.open(name)).keys()).map((file) => file.url))
    }
    return files
  })
  expect(
    requests.some((url) => /diagrams|localIndex|(?:questions|sections)[.-].*\.(?:js|json)$/.test(url))
  ).toBe(false)
  site.down = true
  await page.locator('nav.bottom-nav').getByText('路线', { exact: true }).click()
  await expect(page.locator('.tools h1')).toContainText('学习路线')
  await page.getByRole('button', { name: '全站搜索' }).click()
  await expect(page.locator('dialog input')).toBeVisible()
  await expect(page.locator('dialog [role=alert]')).toContainText('加载失败')
  await page.locator('dialog input').fill('Attention')
  site.down = false
  await page.locator('dialog').getByRole('button', { name: /重试/ }).click()
  await expect(page.locator('dialog input')).toHaveValue('Attention')
  await expect(page.locator('dialog a.entry').first()).toContainText('Attention')
  site.down = true
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).not.toBeVisible()
  await page.locator('.study-list a').first().click()
  await expect(page.getByRole('heading', { name: /离线/ })).toBeVisible()
  await page.getByRole('link', { name: /查看已保存/ }).click()
  await expect(page.locator('#offline h2 small')).toHaveText('0')
})

test('浏览器移除配图后重新校验保存状态，补齐资源后可以离线冷启动', async ({ page, site }) => {
  await start(page, site)
  await saveButton(page).click()
  await expect(removeButton(page)).toBeVisible()
  const removed = await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name)
      for (const request of await cache.keys()) {
        if (request.url.includes('bpe-vocab-tradeoff.svg')) return cache.delete(request)
      }
    }
    return false
  })
  expect(removed).toBe(true)
  await page.goto(site.url + 'me.html')
  await expect(page.locator('#app[data-ready]')).toBeAttached()
  await expect(page.locator('#offline h2 small')).toHaveText('0')
  await page.goto(site.url + token)
  await expect(page.locator('#app[data-ready]')).toBeAttached()
  await saveButton(page).click()
  await expect(removeButton(page)).toBeVisible()
  site.down = true
  await page.reload()
  await verifyImages(page)
})

test('断网翻到未缓存的下一篇，重新联网后重试同一课程', async ({ page, site, browserName, context }) => {
  await start(page, site)
  site.down = true
  if (browserName === 'chromium') await context.setOffline(true)
  await page.locator('nav.turns').getByText('下一篇').click()
  await expect(page.getByRole('heading', { name: /离线/ })).toBeVisible()
  site.down = false
  if (browserName === 'chromium') await context.setOffline(false)
  const retry = page.getByRole('link', { name: '联网后重试' })
  await expect.poll(async () => decodeURI(await retry.getAttribute('href'))).toContain(embedding)
  await retry.click()
  await expect(page.locator('.prose h1')).toContainText('Embedding')
  await expect.poll(() => decodeURI(page.url())).toContain(site.url + embedding)
})

test('升级时活动版本索引缺失仍可迁移唯一旧版的离线课程', async ({ page, site }) => {
  await start(page, site)
  await saveButton(page).click()
  await expect(removeButton(page)).toBeVisible()
  expect(await page.evaluate((scope) => caches.delete('llm101-active:' + scope), site.url)).toBe(true)
  site.root = nextBuild()
  await page.evaluate(async () => {
    await (await navigator.serviceWorker.ready).update()
  })
  const update = page.getByRole('button', { name: /立即更新/ })
  await expect(update).toBeVisible({ timeout: 15000 })
  await Promise.all([page.waitForEvent('load'), update.click()])
  site.down = true
  await page.reload()
  await expect(removeButton(page)).toBeVisible()
  await verifyImages(page)
})
