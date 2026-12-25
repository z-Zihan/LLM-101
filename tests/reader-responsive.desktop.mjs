import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'

const token = 'docs/02-聊天Token与上下文/04-Token到底是什么.html?route=main'
const { articles, routes } = JSON.parse(readFileSync('.site/data/catalog.json'))
const finalStep = articles.find((item) => item.id === routes[0].ids.at(-1)).path.slice(1)
const loaded = (page) => page.locator('.reader[data-ready]')
const current = (page) => page.locator('.rail a[aria-current]')
const progress = (page) => page.getByRole('progressbar')
const paint = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      )
  )
const viewport = async (page, width, height) => {
  await page.setViewportSize({ width, height })
  await paint(page)
}
async function read(page, path = token) {
  await page.goto(path)
  await loaded(page).waitFor()
}
async function place(page) {
  const section = page.locator('.prose h2').nth(4)
  await section.evaluate((el) => scrollBy(0, el.getBoundingClientRect().top - 80))
  await paint(page)
  return section
}
const shapes = [
  [280, 653],
  [320, 480],
  [360, 800],
  [375, 667],
  [390, 844],
  [412, 915],
  [430, 932],
  [568, 320],
  [667, 375],
  [740, 360],
  [767, 1024],
  [768, 1024],
  [844, 390],
  [959, 640],
  [960, 540],
  [1024, 768],
  [1180, 820],
  [1239, 690],
  [1240, 690],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [3840, 2160]
]
test('手机横竖屏、平板、笔记本、超宽屏与 4K 的首页和阅读栏均能命中', async ({ page }) => {
  test.setTimeout(110000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  for (const path of ['./', token]) {
    await page.goto(path)
    await page.locator('#app[data-ready]').waitFor()
    if (path === token) await loaded(page).waitFor()
    for (const [w, h] of shapes) {
      await viewport(page, w, h)
      const result = await page.evaluate(() => {
        const issues = []
        const root = document.documentElement
        if (root.scrollWidth > root.clientWidth) issues.push('水平溢出')
        for (const el of document.querySelectorAll('.mast button,.mast a,.dock a,.resume .primary')) {
          const box = el.getBoundingClientRect()
          if (!box.width) continue
          if (
            box.width < 44 ||
            box.height < 44 ||
            // WebKit can round the last third of a flex row up by 1/64 CSS px.
            box.left < -0.02 ||
            box.right > innerWidth + 0.02 ||
            !el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2))
          )
            issues.push(el.textContent.trim() || el.title)
        }
        const body = document.querySelector('.prose')
        const railCount = [...document.querySelectorAll('aside.rail')].filter(
          (el) => el.clientWidth
        ).length
        if (
          body &&
          (body.clientWidth > 800 || (body.clientWidth < innerWidth * 0.8 && innerWidth < 768))
        )
          issues.push('正文宽度 ' + body.clientWidth)
        return { issues, railCount }
      })
      expect
        .soft(result, path + ' @ ' + w + '×' + h)
        .toEqual({ issues: [], railCount: path === token ? Number(w >= 960) + Number(w >= 1240) : 0 })
    }
  }
  expect(errors).toEqual([])
})

test('固定栏宽下拖宽和改变窗口高度，滚动后进度仍更新并存储', async ({ page }) => {
  await read(page)
  await place(page)
  await viewport(page, 1580, 900)
  await viewport(page, 1580, 550)
  const ratio = () =>
    page.evaluate(() =>
      String(Math.round((scrollY * 100) / (document.documentElement.scrollHeight - innerHeight)))
    )
  await expect(progress(page)).toHaveAttribute('aria-valuenow', await ratio())
  await page.keyboard.press('End')
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '100')
  await expect
    .poll(() =>
      loaded(page).evaluate(
        (el) => JSON.parse(localStorage.getItem('llm101:v2:records'))?.[el.dataset.article]?.percent
      )
    )
    .toBe(100)
  await viewport(page, 700, 844)
  expect(Number(await progress(page).getAttribute('aria-valuenow'))).toBeGreaterThan(90)
})

for (const [from, to] of [
  [390, 1440],
  [1440, 390]
]) {
  test('翻篇和后退之间窗口从 ' + from + ' 变为 ' + to + '，返回原段落', async ({ page }) => {
    await viewport(page, from, 844)
    await read(page)
    const section = await place(page)
    await expect(section).toBeInViewport()
    const before = (await section.boundingBox()).y
    await page.locator('.turns a').last().click()
    await expect(loaded(page).locator('h1')).toContainText('Embedding')
    await viewport(page, to, 844)
    await page.goBack()
    await expect(loaded(page).locator('h1')).toContainText('看文字怎么进入模型')
    await expect.poll(async () => Math.abs((await section.boundingBox()).y - before)).toBeLessThan(60)
  })
}

test('宽屏目录自动显示当前课，末节可定位，从头阅读后 Tab 不跳回文末', async ({ page }) => {
  await viewport(page, 390, 844)
  await read(page, finalStep + '?route=main')
  await viewport(page, 1440, 900)
  await expect(current(page)).toBeInViewport({ ratio: 1 })
  expect(await page.evaluate(() => scrollY)).toBe(0)
  const item = page.locator('.rail.outline .dir-list button').last()
  const label = await item.innerText()
  await item.click()
  await expect(item).toHaveAttribute('aria-current', 'location')
  await expect(item).toBeInViewport({ ratio: 1 })
  expect(decodeURIComponent(new URL(page.url()).hash)).toContain(
    await page.locator('.prose :is(h2,h3)').last().getAttribute('id')
  )
  expect(await page.locator('.prose :is(h2,h3)').last().textContent()).toContain(label)
  await page.locator('.lesson-end').getByText('从头阅读').press('Enter')
  await expect(loaded(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '0')
})

test('矮屏目录和嵌套搜索都能显示当前课，字号边界焦点可见', async ({ page }) => {
  await read(page, finalStep + '?route=main')
  for (const [w, h] of [
    [320, 256],
    [320, 480],
    [844, 390],
    [960, 490],
    [1440, 720]
  ]) {
    await viewport(page, w, h)
    await page.locator('.turns button').click()
    const dialog = page.locator('dialog[open]')
    const search = dialog.getByRole('button', { name: '搜索', exact: true })
    const active = dialog.locator('[aria-current=step]')
    await expect(search).toBeInViewport({ ratio: 1 })
    await expect(active).toBeInViewport({ ratio: 1 })
    await search.click()
    await expect(dialog.getByRole('searchbox')).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(search).toBeInViewport({ ratio: 1 })
    await expect(active).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(page.locator('.turns button')).toBeFocused()
  }
  await page.locator('.aa').press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('.stepper button').first()).toBeDisabled()
  await expect(page.locator('.stepper button').last()).toBeFocused()
})

test('全站搜索快捷键、键盘关闭和阅读栏控制', async ({ page }) => {
  await read(page)
  await page.keyboard.press('Control+k')
  const box = page.getByRole('searchbox')
  await expect(box).toBeFocused()
  await box.fill('上下文窗口')
  await expect(page.locator('dialog a.entry').first()).toContainText('上下文')
  await page.keyboard.press('Escape')
  await expect(box).toHaveCount(0)
  await page.mouse.move(640, 420)
  await page.mouse.wheel(0, 380)
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0)
  await paint(page)
  await page.mouse.wheel(0, 450)
  await expect(page.locator('.turns.bar-away')).toHaveCount(1)
  await expect(page.locator('.turns button')).toBeInViewport({ ratio: 1 })
  await page.locator('.site-search').click()
  await expect(box).toBeFocused()
})

for (const colorScheme of ['light', 'dark']) {
  test.describe('桌面 ' + colorScheme, () => {
    test.use({ colorScheme })
    test('首页、阅读、搜索和设置的自动可访问性检查', async ({ page }) => {
      for (const path of ['./', token, 'settings', 'search']) {
        if (path === 'settings') await page.locator('.aa').click()
        else if (path === 'search') {
          await page.keyboard.press('Escape')
          await page.locator('.site-search').click()
          await page.getByRole('searchbox').fill('词元')
          await page.locator('dialog a.entry').first().waitFor()
        } else {
          await page.goto(path)
          await page.locator('#app[data-ready]').waitFor()
          if (path === token) await loaded(page).waitFor()
        }
        await paint(page)
        const audit = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze()
        expect
          .soft(
            audit.violations.map((v) => [
              v.id,
              v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary])
            ]),
            path
          )
          .toEqual([])
      }
    })
  })
}

test('调整旧标签页宽度不能覆盖另一个标签页刚保存的段落', async ({ page, context }) => {
  await read(page)
  const other = await context.newPage()
  await read(other)
  await place(other)
  const record = () =>
    loaded(page).evaluate((el) => {
      const current = JSON.parse(localStorage.getItem('llm101:v2:records'))[el.dataset.article]
      return current.pos
    })
  await expect.poll(record).toBeTruthy()
  const saved = await record()
  await viewport(page, 390, 844)
  // Wait beyond the 350ms trailing save and force the pagehide flush as well.
  await page.waitForTimeout(500)
  await page.goto('./')
  await page.locator('#app[data-ready]').waitFor()
  await expect(page.locator('.resume .primary')).toContainText('继续学习')
  await page.locator('.resume .primary').click()
  await loaded(page).waitFor()
  expect(await record()).toBe(saved)
  await expect(page.locator('.prose h2').nth(4)).toBeInViewport()
})

test('旧窗口从文末变高后，首页仍继续最近阅读的新课', async ({ page, context }) => {
  await viewport(page, 1440, 480)
  await read(page)
  await page.keyboard.press('End')
  await expect(progress(page)).toHaveAttribute('aria-valuenow', '100')
  const other = await context.newPage()
  await read(
    other,
    await page
      .locator('.turns a')
      .last()
      .evaluate((el) => el.href)
  )
  await expect(loaded(other).locator('h1')).toContainText('Embedding')
  await viewport(page, 1440, 980)
  await page.waitForTimeout(500)
  await page.goto('./')
  await page.locator('#app[data-ready]').waitFor()
  await expect(page.locator('.resume')).toContainText('Embedding')
})
