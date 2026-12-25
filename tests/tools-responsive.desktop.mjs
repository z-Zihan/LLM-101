import { test, expect } from '@playwright/test'

async function open(page, url) {
  await page.goto(url)
  await page.locator('#app[data-ready] .tool-controls h1').waitFor()
}

const screens = [
  'routes.html',
  'routes.html?route=topic-02',
  'questions.html',
  'glossary.html',
  'map.html?id=token&view=tree',
  'me.html'
]

test('五个学习工具在窄屏、平板和宽屏间重排，操作区不截断', async ({ page }) => {
  for (const url of screens) {
    await open(page, url)
    for (const [width, height] of [
      [320, 256],
      [390, 844],
      [768, 1024],
      [959, 620],
      [960, 600],
      [1024, 768],
      [1440, 900],
      [1920, 1080]
    ]) {
      await page.setViewportSize({ width, height })
      const report = await page.locator('.tool-page').evaluate((root) => {
        const controls = root.querySelector('.tool-controls')
        const left = controls.getBoundingClientRect()
        const right = root.querySelector('.tool-content').getBoundingClientRect()
        const clipped = [...root.querySelectorAll('a,button,input,select')].filter((el) => {
          const box = el.getBoundingClientRect()
          return box.width && (box.width < 44 || box.height < 44 || box.x < 0 || box.right > innerWidth)
        })
        return {
          stacked: left.bottom <= right.top + 1,
          split: left.right < right.left,
          sticky: getComputedStyle(controls).position === 'sticky',
          overflow: document.documentElement.scrollWidth > innerWidth,
          clipped: clipped.map((el) => el.outerHTML.slice(0, 100))
        }
      })
      expect.soft(report, url + ' ' + width).toEqual({
        stacked: width < 960,
        split: width >= 960,
        sticky: width >= 960 && height >= 608,
        overflow: false,
        clipped: []
      })
    }
  }
})

test('问题库追加保留位置，左栏变更筛选后首条可见，收藏可从我的打开', async ({ page }) => {
  await open(page, 'questions.html')
  const rows = page.locator('.question')
  const level = page.getByLabel('按难度筛选')
  await page.getByRole('button', { name: '显示更多问题' }).click()
  await expect(rows).toHaveCount(40)
  await expect(rows.first()).not.toBeInViewport()
  await expect(level).toBeInViewport({ ratio: 1 })
  await level.selectOption('advanced')
  await expect(rows.first()).toContainText('高阶')
  await expect(rows.first()).toBeInViewport({ ratio: 1 })
  const title = await rows.first().locator('h2').innerText()
  await rows.first().getByRole('button', { name: '收藏问题' }).click()
  await open(page, 'me.html')
  const shortcut = page
    .getByRole('navigation', { name: '学习记录' })
    .getByRole('link', { name: '收藏问题' })
  await shortcut.press('Enter')
  await expect(page).toHaveURL(/#questions$/)
  const bookmark = page.locator('#questions a')
  await expect(bookmark).toHaveText(title)
  await expect(bookmark).toBeInViewport({ ratio: 1 })
  await bookmark.click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first().locator('h2')).toHaveText(title)
})

test('左栏在较长路线中可以往返跳转，切换主线显示开头', async ({ page }) => {
  await open(page, 'routes.html?tab=topics')
  const picker = page.getByLabel('跳转专题')
  for (const id of ['topic-history', 'topic-01', 'topic-13']) {
    await picker.selectOption(id)
    await expect(page.locator('#group-' + id + ' .study-list a').first()).toBeInViewport({ ratio: 1 })
    await expect(picker).toBeInViewport({ ratio: 1 })
  }
  // Closing a long group above the clicked heading can move the newly
  // expanded group entirely under the sticky site navigation.
  await picker.selectOption('topic-03')
  await page.locator('#group-topic-04 h2 button').click()
  await expect(page.locator('#group-topic-04 .study-list a').first()).toBeInViewport({ ratio: 1 })
  await page.getByRole('button', { name: '主线', exact: true }).click()
  await expect(page.locator('.study-list a').first()).toBeInViewport({ ratio: 1 })
})

test('窄矮窗口搜索首行直接可读，键盘可进入结果和返回', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await open(page, 'routes.html')
  await page.getByRole('button', { name: '全站搜索', exact: true }).click()
  const input = page.locator('dialog input')
  await input.fill('Token')
  const first = page.locator('dialog a.entry').first()
  await expect(first).toBeVisible()
  const enoughSpace = await first.locator('strong').evaluate((title) => {
    const bottom = title.closest('.results').getBoundingClientRect().bottom
    const line = parseFloat(getComputedStyle(title).lineHeight)
    return title.getBoundingClientRect().top + line <= Math.min(innerHeight, bottom)
  })
  expect(enoughSpace).toBe(true)
  await input.press('ArrowDown')
  await expect(first).toBeFocused()
  await first.press('ArrowUp')
  await expect(input).toBeFocused()
})
