import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

const screens = [
  ['routes', 'routes.html'],
  ['topics', 'routes.html?route=topic-02'],
  ['questions', 'questions.html'],
  ['glossary', 'glossary.html?id=token'],
  ['map', 'map.html?id=attention'],
  ['tree', 'map.html?id=token&view=tree'],
  ['search', './']
]

async function audit(page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  return violations.map((v) => ({
    rule: v.id,
    nodes: v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary])
  }))
}

for (const colorScheme of ['light', 'dark']) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test('学习工具亮暗对比度、可访问名称和布局 · ' + colorScheme, async ({ page }, testInfo) => {
      test.setTimeout(90000)
      const dir = process.env.TOOLS_SCREENSHOTS
      if (dir) await mkdir(dir, { recursive: true })
      for (const [screen, url] of screens) {
        await test.step(screen, async () => {
          await page.setViewportSize({ width: 390, height: 844 })
          await page.goto(url)
          await page.locator('#app[data-ready]').waitFor()
          if (screen === 'search') {
            await page.getByRole('button', { name: '全站搜索', exact: true }).click()
            await page.getByRole('searchbox').fill('词元')
            await page.locator('.search a.entry mark').first().waitFor()
          } else await page.locator('main .tools h1').waitFor()
          // A WebKit viewport switch can retain pre-paint inherited CSS values.
          // Capture the rendered frame before checking contrast in both engines.
          await page.screenshot()
          await expect(page.locator('body')).toHaveCSS(
            'background-color',
            colorScheme === 'dark' ? 'rgb(20, 24, 32)' : 'rgb(255, 255, 255)'
          )
          expect.soft(await audit(page), screen).toEqual([])
          for (const [width, height] of [
            [390, 844],
            [320, 720],
            [768, 1024],
            [1440, 900]
          ]) {
            await page.setViewportSize({ width, height })
            const layout = await page.evaluate(() => {
              const els = [
                ...document.querySelectorAll('.tools a,.tools button,.tools input,.tools select')
              ]
              const tiny = els.filter((el) => {
                const rect = el.getBoundingClientRect()
                return rect.width && rect.height && (rect.width < 44 || rect.height < 44)
              })
              return {
                overflow: document.documentElement.scrollWidth > innerWidth,
                smallTargets: tiny.map((el) => el.outerHTML.slice(0, 80))
              }
            })
            expect.soft(layout, screen + ' ' + width).toEqual({ overflow: false, smallTargets: [] })
            if (dir)
              await page.screenshot({
                path: join(dir, [screen, testInfo.project.name, colorScheme, width].join('-') + '.png'),
                animations: 'disabled'
              })
          }
        })
      }
    })
  })
}
