import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { base } from '../site/env.mjs'
const token = 'docs/02-聊天Token与上下文/04-Token到底是什么.html'
const embed = 'docs/08-RAG与知识库/03-Embedding是什么.html'
const app = (page) => page.locator('#app[data-ready]')
const reader = (page) => page.locator('.reader[data-ready]')
const button = (page, name) => page.getByRole('button', { name, exact: true })
const next = (page) => page.locator('.turns a').last()
const opened = (page) => page.locator('dialog[open]')
const idle = (page) =>
  page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))))
async function enter(page, path = token) {
  await page.goto(path)
  await reader(page).waitFor()
}
async function position(page) {
  return page.evaluate(() => {
    const p =
      [...document.querySelectorAll('.prose [data-pos]')]
        .filter((el) => el.getBoundingClientRect().top <= 110)
        .at(-1) || document.querySelector('.prose [data-pos]')
    return { y: scrollY, key: p.dataset.pos, offset: p.getBoundingClientRect().top }
  })
}
async function travel(page) {
  const anchor = page.locator('.prose p').filter({ hasText: 'Byte Pair Encoding' }).first()
  await anchor.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 80))
  await expect(page.getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', '0')
  await idle(page)
  await page.evaluate(() => scrollBy(0, -26))
  await idle(page)
  return position(page)
}
async function near(page, spot, limit = 60) {
  await expect
    .poll(async () =>
      page.evaluate((s) => {
        const el = document.querySelector('[data-pos="' + s.key + '"]')
        return Math.abs(el.getBoundingClientRect().top - s.offset)
      }, spot)
    )
    .toBeLessThan(limit)
}

test('真实通勤路径，查词、刷新、设置、关页续读、收藏及完成', async ({ page, context }) => {
  await enter(page, token + '?route=main')
  const id = await reader(page).getAttribute('data-article')
  const initial = await travel(page)
  expect(initial.y).toBeGreaterThan(1800)
  await page.reload()
  await reader(page).waitFor()
  await near(page, initial)
  await page.close()
  const cold = await context.newPage()
  await cold.goto('./')
  await cold.getByRole('link', { name: '继续学习' }).tap()
  await reader(cold).waitFor()
  await expect(reader(cold)).toHaveAttribute('data-article', id)
  await near(cold, initial)
  const term = cold.locator('.term-hint').filter({ hasText: 'BPE' }).first()
  await term.tap()
  await expect(opened(cold).locator('h3')).not.toBeEmpty()
  await cold.goBack()
  await expect(opened(cold)).toHaveCount(0)
  await near(cold, initial)
  await button(cold, '阅读设置').tap()
  await button(cold, 'A+ 增大字号').tap()
  await expect(cold.locator('output')).toHaveText('18')
  await button(cold, '完成').tap()
  await expect(opened(cold)).toHaveCount(0)
  await near(cold, initial)
  const changed = await position(cold)
  await button(cold, '收藏文章').tap()
  await expect(cold.getByRole('status')).toContainText('已收藏')
  await cold.reload()
  await reader(cold).waitFor()
  await near(cold, changed)
  await expect(cold.locator('.prose')).toHaveCSS('font-size', '18px')
  await button(cold, '取消收藏').tap()
  await cold.locator('.lesson-end .primary').tap()
  await expect(reader(cold).locator('h1')).toContainText('Embedding')
  await expect(cold).toHaveURL(/route=main/)
  await cold.locator('.brand').tap()
  await expect(cold.locator('.summary')).toContainText('主线已学完 1 篇')
  await cold.locator('.resume .primary').tap()
  await expect(reader(cold).locator('h1')).toContainText('Embedding')
  await cold.locator('.turns a').first().tap()
  await expect(reader(cold).locator('h1')).toContainText('看文字怎么进入模型')
  await button(cold, '取消已学').tap()
  await cold.goto('me.html')
  await expect(cold.locator('#done h2 small')).toHaveText('0')
  await expect(cold.locator('#stars h2 small')).toHaveText('0')
})
test('文章设置、键盘焦点、系统主题、提示开关、点击遮罩', async ({ page }) => {
  await enter(page)
  const aa = button(page, '阅读设置')
  await aa.focus()
  await page.keyboard.press('Enter')
  await expect(button(page, '完成')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(button(page, 'A− 减小字号')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(button(page, 'A− 减小字号')).toBeDisabled()
  for (let n = 16; n < 22; n++) await button(page, 'A+ 增大字号').tap()
  await expect(button(page, 'A+ 增大字号')).toBeDisabled()
  await button(page, '宽松').tap()
  await expect(page.locator('.prose')).toHaveCSS('line-height', '44px')
  await button(page, '深色').tap()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await button(page, '浅色').tap()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await page.getByRole('switch').tap()
  await expect(page.locator('.term-hint').first()).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(aa).toBeFocused()
  await aa.tap()
  await button(page, '恢复默认').tap()
  await expect(page.locator('output')).toHaveText('17')
  await expect(page.getByRole('switch')).toHaveAttribute('aria-checked', 'true')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.touchscreen.tap(26, 144)
  await expect(opened(page)).toHaveCount(0)
  await expect(page.locator('.term-hint').first()).toBeEnabled()
})

test('目录定位、复制锚点、临时补读与返回、从头阅读', async ({ page, context, browserName }) => {
  await enter(page)
  const section = page.locator('.prose h2').nth(3)
  const heading = (await section.innerText()).trim()
  await button(page, '目录').tap()
  await expect(opened(page).locator('[aria-current=step]')).toBeInViewport()
  await button(page, '本文大纲').tap()
  await opened(page).getByRole('button', { name: heading }).click()
  await expect(opened(page)).toHaveCount(0)
  await expect.poll(() => section.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(63)
  await expect(section).toBeInViewport()
  const url = page.url()
  expect(url).toContain('#')
  await button(page, '目录').tap()
  await expect(opened(page).locator('[aria-current=location]')).toBeInViewport()
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-write', 'clipboard-read'])
    await button(page, '复制链接').click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url)
  }
  await page.keyboard.press('Escape')
  await page.locator('.prose .term-hint').first().tap()
  const before = await position(page)
  await page.getByText('阅读详解').tap()
  await expect(page.locator('.return-link')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.return-link')).toHaveCount(0)
  await near(page, before)
  await page.goto(url)
  await reader(page).waitFor()
  await expect(section).toBeInViewport()
  await button(page, '目录').tap()
  await opened(page).getByText('从头阅读').tap()
  await expect(opened(page)).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  expect(new URL(page.url()).hash).toBe('')
  await page.reload()
  await reader(page).waitFor()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('新用户连续遍历完整主线、30 次以上切页、弹层循环、重复点击保护', async ({ page }) => {
  test.setTimeout(110000)
  await page.addInitScript(() => {
    const original = window.addEventListener
    const watched = new Set()
    window.addEventListener = function (type, listener, options) {
      if (options?.signal && ['scroll', 'touchmove', 'wheel', 'pagehide', 'keydown'].includes(type)) {
        watched.add(listener)
        options.signal.addEventListener('abort', () => watched.delete(listener), { once: true })
      }
      return original.call(this, type, listener, options)
    }
    window.activeReaderListeners = () => watched.size
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  const expected = [
    ...readFileSync('知识网络.md', 'utf8')
      .split('## 主学习路线')[1]
      .split('\n## ')[0]
      .matchAll(/^[1-9]\d*\. .*?\(\.\/(.+?)\.md\)/gm)
  ].map((m) => base + m[1] + '.html')
  await page.goto('./')
  await app(page).waitFor()
  await page.getByRole('link', { name: '开始学习' }).tap()
  await expect(reader(page).locator('h1')).toContainText('AI 到底是什么')
  const count = await page.locator('*').count()
  const listeners = await page.evaluate(() => window.activeReaderListeners())
  expect(listeners).toBeGreaterThan(0)
  for (let i = 0; i < 20; i++) {
    await button(page, '阅读设置').tap()
    await button(page, '完成').tap()
    await expect(opened(page)).toHaveCount(0)
    await button(page, '目录').tap()
    await page.keyboard.press('Escape')
    await expect(opened(page)).toHaveCount(0)
  }
  await expect(page.locator('html')).not.toHaveClass(/locked/)
  expect(await page.locator('*').count()).toBeLessThanOrEqual(count + 2)
  const seen = new Set()
  for (const [i, path] of expected.entries()) {
    await expect.poll(() => decodeURI(new URL(page.url()).pathname)).toBe(path)
    await expect(reader(page)).toHaveAttribute(
      'data-article',
      JSON.parse(readFileSync('.site/data/catalog.json')).articles.find(
        (a) => base + a.path.slice(1) === path
      ).id
    )
    seen.add(await reader(page).getAttribute('data-article'))
    if (i === expected.length - 1) break
    if (i === 0) await next(page).dblclick()
    else {
      await page.waitForFunction(
        () => performance.now() - window.previousTap > 340 || !window.previousTap
      )
      await next(page).tap()
    }
    await page.evaluate(() => {
      window.previousTap = performance.now()
    })
    await expect.poll(() => decodeURI(new URL(page.url()).pathname)).toBe(expected[i + 1])
  }
  expect(seen.size).toBe(expected.length)
  expect(await page.evaluate(() => window.activeReaderListeners())).toBe(listeners)
  await expect(next(page)).toHaveText('回到路线')
  expect(await page.evaluate(() => localStorage.getItem('llm101:v2:done'))).toBeNull()
  await button(page, '标记已学完').tap()
  await expect(page.locator('.lesson-end')).toContainText('复习本路线')
  expect(errors).toEqual([])
})

test('禁用存储及损坏记录不阻断搜索和翻篇', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('disabled', 'SecurityError')
      }
    })
  })
  await enter(page)
  await expect(page.locator('.toast')).toContainText('存储不可用')
  await next(page).tap()
  await expect(reader(page).locator('h1')).toContainText('Embedding')
  await button(page, '目录').tap()
  await opened(page).getByText('搜索').tap()
  await page.getByRole('searchbox').fill('注意力机制')
  await expect(opened(page).locator('mark').first()).toHaveText('注意力机制')
})

test('多标签并行保存、快速切页、旋转、返回位置不串页', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(() => localStorage.setItem('llm101:v2:records', '[corrupt'))
  await enter(page)
  const spot = await travel(page)
  await page.setViewportSize({ width: 844, height: 390 })
  await near(page, spot)
  await page.setViewportSize({ width: 390, height: 844 })
  await near(page, spot)
  await page.evaluate(() => window.scrollBy(0, -70))
  await idle(page)
  const before = await position(page)
  const second = await context.newPage()
  await enter(second, embed)
  const writes = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let count = 0
        function onStorage(e) {
          if (e.key?.includes('records')) count++
        }
        window.addEventListener('storage', onStorage)
        setTimeout(() => {
          window.removeEventListener('storage', onStorage)
          resolve(count)
        }, 1150)
      })
  )
  expect(writes).toBe(0)
  await button(second, '收藏文章').tap()
  await button(page, '收藏文章').tap()
  await next(page).tap()
  await expect(reader(page).locator('h1')).toContainText('Embedding')
  await page.goBack()
  await expect(reader(page).locator('h1')).toContainText('看文字怎么进入模型')
  await near(page, before)
  await second.goto('me.html')
  await expect(second.locator('#stars h2 small')).toHaveText('2')
  await expect(second.locator('#recent h2 small')).toHaveText('2')
})

test('目录跳转后继续下滑，刷新优先最近段落，旧链接仍可明确打开', async ({ page }) => {
  await enter(page)
  await button(page, '目录').tap()
  await button(page, '本文大纲').tap()
  await opened(page).locator('.dir-list button').nth(1).tap()
  await expect(page).toHaveURL(/#token-/)
  const target = page.url()
  const spot = await travel(page)
  await expect.poll(() => new URL(page.url()).hash).toBe('')
  await page.reload()
  await reader(page).waitFor()
  await near(page, spot)
  await page.goto(target)
  await reader(page).waitFor()
  const heading = page.locator('.prose h2').nth(1)
  await expect(heading).toBeInViewport()
  expect(await heading.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThan(60)
})

test('加载失败保留图位，重试放大，浏览器返回只关闭图片', async ({ page }) => {
  await page.route('**/token-bpe-embedding.svg', (route) => route.abort(), { times: 1 })
  await enter(page)
  const image = page.locator('.prose img').first()
  await expect(image).toHaveAttribute('data-failed', '')
  const prompt = page.getByText('图片加载失败，点按重试', { exact: true })
  await expect(prompt).toBeVisible()
  await image.scrollIntoViewIfNeeded()
  const box = await image.boundingBox()
  await image.tap()
  await expect(image).not.toHaveAttribute('data-failed', '')
  await expect(prompt).toBeHidden()
  expect((await image.boundingBox()).height).toBeCloseTo(box.height)
  const spot = await position(page)
  await image.tap()
  await expect(page.locator('.pswp')).toBeVisible()
  await page.goBack()
  await expect(page.locator('.pswp')).toHaveCount(0)
  await near(page, spot)
})

test('图片失败后键盘重试可恢复查看器入口', async ({ page }) => {
  await page.route('**/token-bpe-embedding.svg', (route) => route.abort(), { times: 1 })
  await enter(page)
  const image = page.locator('.prose img').first()
  const prompt = page.getByText('图片加载失败，点按重试', { exact: true })
  await image.scrollIntoViewIfNeeded()
  await expect(prompt).toBeVisible()
  await expect(image).toHaveAccessibleName(/^重试加载图片/)
  await image.press('Enter')
  await expect(prompt).toBeHidden()
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
  await expect(image).toHaveAccessibleName(/^放大图片/)
  await image.press('Enter')
  await expect(page.locator('.pswp')).toBeVisible()
})

test.describe('连续断图', () => {
  // A newly activated worker can answer a retry without hitting page.route.
  // Keep the worker enabled for the normal touch and keyboard tests above.
  test.use({ serviceWorkers: 'block' })
  test('图片连续失败后键盘重试可恢复查看器入口', async ({ page }) => {
    const attempts = []
    await page.route('**/token-bpe-embedding.svg*', (route) => {
      attempts.push(route.request().url())
      return attempts.length < 3 ? route.abort() : route.continue()
    })
    await enter(page)
    const image = page.locator('.prose img').first()
    const prompt = page.getByText('图片加载失败，点按重试', { exact: true })
    await image.scrollIntoViewIfNeeded()
    await expect(prompt).toBeVisible()
    await expect(image).toHaveAccessibleName(/^重试加载图片/)
    await image.press('Enter')
    await expect.poll(() => attempts.length).toBe(2)
    await expect.poll(() => image.evaluate((img) => img.complete)).toBe(true)
    await expect(prompt).toBeVisible()
    await image.press('Enter')
    await expect(prompt).toBeHidden()
    expect(new Set(attempts).size).toBe(3)
    await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
    await expect(image).toHaveAccessibleName(/^放大图片/)
    await image.press('Enter')
    await expect(page.locator('.pswp')).toBeVisible()
  })
})

test('配额不足仍可调字号、读文和前进', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await enter(page)
  await expect(page.locator('.toast')).toContainText('存储不可用')
  await button(page, '阅读设置').tap()
  await button(page, 'A+ 增大字号').tap()
  await button(page, '完成').tap()
  await expect(page.locator('.prose')).toHaveCSS('font-size', '18px')
  await next(page).tap()
  await expect(reader(page).locator('h1')).toContainText('Embedding')
})

test('真实 404、可搜索返回、中文深链和分享元信息', async ({ page }) => {
  const response = await page.goto('not-a-lesson.html')
  expect(response.status()).toBe(404)
  await expect(page.locator('main h1')).toContainText('404')
  await page.getByText('返回首页').tap()
  await expect(page.locator('.resume')).toBeVisible()
  await enter(page)
  const meta = await page.locator('link[rel=canonical]').getAttribute('href')
  expect(decodeURI(new URL(meta, page.url()).pathname)).toBe(base + token)
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /中国的首都是北京/)
  await page.reload()
  await expect(reader(page).locator('h1')).toContainText('中国的首都是北京')
})

for (const colorScheme of ['light', 'dark']) {
  test.describe('阅读无障碍 ' + colorScheme, () => {
    test.use({ colorScheme })
    test('首页、正文、设置和我的学习 WCAG 扫描', async ({ page }) => {
      for (const path of ['./', token, 'settings', 'me.html']) {
        if (path === 'settings') await button(page, '阅读设置').tap()
        else {
          await page.goto(path)
          await app(page).waitFor()
        }
        if (path === token) await reader(page).waitFor()
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect
          .soft(
            violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary])]),
            path
          )
          .toEqual([])
      }
    })
  })
}

test('嵌套面板按层关闭，搜索结果不留下额外返回记录', async ({ page }) => {
  await enter(page)
  await button(page, '目录').tap()
  await button(page, '本文大纲').tap()
  await opened(page).getByText('搜索').tap()
  await page.getByRole('searchbox').waitFor()
  await page.goBack()
  await expect(button(page, '本文大纲')).toHaveAttribute('aria-pressed', 'true')
  await opened(page).getByText('搜索').tap()
  await page.getByRole('searchbox').fill('Attention')
  await opened(page).locator('.entry').first().tap()
  await expect(reader(page).locator('h1')).toContainText('互相')
  await page.goBack()
  await expect(reader(page).locator('h1')).toContainText('中国的首都是北京')
  await expect(opened(page)).toHaveCount(0)
})

test('段落更新后仍可继续，分享锚点优先，已删除收藏可清理', async ({ page }) => {
  await enter(page)
  const id = await reader(page).getAttribute('data-article')
  const anchor = await page.locator('.prose h2').nth(3).getAttribute('id')
  await page.goto('./')
  await page.evaluate(
    ({ id, anchor }) => {
      localStorage.setItem(
        'llm101:v2:records',
        JSON.stringify({ [id]: { route: 'main', anchor, pos: 'deleted', percent: 52, time: 1 } })
      )
      localStorage.setItem('llm101:v2:stars', '["missing-article"]')
    },
    { id, anchor }
  )
  await enter(page)
  await expect(page.locator('.prose h2').nth(3)).toBeInViewport()
  await expect(page.locator('.toast')).toContainText('文章已更新')
  await page.goto('me.html')
  await page.locator('#stars button').tap()
  await expect(page.locator('#stars h2 small')).toHaveText('0')
})
