import { test, expect } from '@playwright/test'

// Chromium exposes simultaneous touch points over CDP. WebKit's Playwright
// transport only exposes tap, covered separately in the main reader suite.
test('双指缩放、拖动、双击复位与关闭', async ({ page, context }) => {
  await page.goto('docs/02-聊天Token与上下文/04-Token到底是什么.html')
  await page.locator('.reader[data-ready]').waitFor()
  await page.locator('.prose img').first().tap()
  const photo = page.locator('.pswp__img:not(.pswp__img--placeholder)')
  await photo.waitFor()
  const initial = await photo.boundingBox()
  const client = await context.newCDPSession(page)
  async function touch(type, ...coords) {
    const touchPoints = coords.map((x, id) => ({ x, id, y: 410 }))
    await client.send('Input.dispatchTouchEvent', { type, touchPoints })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
  }
  await touch('touchStart', 164, 226)
  for (let i = 1; i <= 8; i++) await touch('touchMove', 164 - i * 14, 226 + i * 14)
  await touch('touchEnd')
  await expect.poll(async () => (await photo.boundingBox()).width).toBeGreaterThan(initial.width * 1.6)
  const enlarged = await photo.boundingBox()
  await touch('touchStart', 220)
  for (let i = 1; i <= 7; i++) await touch('touchMove', 220 - i * 12)
  await touch('touchEnd')
  await expect.poll(async () => (await photo.boundingBox()).x).toBeLessThan(enlarged.x - 32)
  await page.touchscreen.tap(188, 408)
  await page.touchscreen.tap(188, 408)
  await expect
    .poll(async () => Math.abs((await photo.boundingBox()).width - initial.width))
    .toBeLessThan(3)
  await page.getByRole('button', { name: '关闭图片' }).tap()
  await expect(page.locator('.pswp')).toHaveCount(0)
})

test('代码复制保留字符图排版，切后台前提交待写位置', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.goto('docs/02-聊天Token与上下文/04-Token到底是什么.html')
  const reader = page.locator('.reader[data-ready]')
  await reader.waitFor()
  const id = await reader.getAttribute('data-article')
  const code = await page.locator('.prose pre code').first().innerText()
  await page.locator('.prose button.copy').first().click()
  await expect(page.getByRole('status')).toContainText('代码已复制')
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(code)
  const client = await context.newCDPSession(page)
  await page.evaluate(() => window.scrollTo(0, 4560))
  await client.send('Page.setWebLifecycleState', { state: 'frozen' })
  await client.send('Page.setWebLifecycleState', { state: 'active' })
  await expect
    .poll(() =>
      page.evaluate((id) => JSON.parse(localStorage.getItem('llm101:v2:records'))[id]?.percent, id)
    )
    .toBeGreaterThan(30)
})
