import { chromium, webkit } from 'playwright'
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { base } from '../site/env.mjs'
import sharp from 'sharp'

// A run never overwrites an earlier set. Compare only against an explicitly
// approved directory, on the same host, browser and system fonts.
const out = resolve(process.env.SHOTS || '../LLM-101-visual-' + Date.now())
if (existsSync(out)) throw Error('截图目录已存在，请另选 SHOTS 路径。')
mkdirSync(out, { recursive: true })
const approved = process.env.APPROVED
const url = process.env.PREVIEW || 'http://127.0.0.1:4173' + base
const diff = []
const engine = process.env.ENGINE === 'webkit' ? webkit : chromium
const browser = await engine.launch({
  executablePath: engine === chromium ? process.env.PW_CHROME : undefined
})
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  colorScheme: 'light',
  reducedMotion: 'reduce',
  locale: 'zh-CN'
})
const page = await context.newPage()
const token = 'docs/02-聊天Token与上下文/04-Token到底是什么.html'
const mark = page.locator('.prose [data-term=bpe]')
const button = (name) => page.getByRole('button', { name, exact: true })
async function goto(path = '') {
  await page.goto(url + path)
  await page.locator('#app[data-ready]').waitFor()
  if (path.startsWith('docs/')) await page.locator('.reader[data-ready]').waitFor()
}
async function settle() {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    )
  })
}
async function shot(name) {
  await settle()
  const file = name + '.png'
  const raw = await page.screenshot({ path: resolve(out, file), animations: 'disabled' })
  console.log(file)
  if (!approved) return
  const expected = readFileSync(resolve(approved, file))
  if (expected.equals(raw)) return
  const decode = (b) => sharp(b).removeAlpha().raw().toBuffer()
  const [a, b] = await Promise.all([decode(raw), decode(expected)])
  const pixels = a.reduce((n, value, i) => n + (Math.abs(value - b[i]) > 8), 0)
  if (pixels || a.length !== b.length) diff.push({ file, channels: pixels })
}
try {
  await goto()
  await shot('00-new')
  await page.locator('.resume .primary').click()
  await page.locator('.reader[data-ready]').waitFor()
  await shot('first')
  await goto(token + '?route=main')
  await shot('02-reader')
  await button('阅读设置').tap()
  await button('浅色').tap()
  await shot('03-settings')
  await button('完成').tap()
  await mark.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 131))
  await settle()
  await page.evaluate(() => scrollBy(0, -32))
  await settle()
  await page.getByRole('progressbar').filter({ visible: true }).waitFor()
  await shot('middle')
  await button('目录').tap()
  await page.locator('dialog[open] [aria-current=location]').waitFor()
  await shot('outline')
  await button('课程目录').tap()
  await shot('directory')
  await page.keyboard.press('Escape')
  await mark.tap()
  await page.locator('dialog h3').waitFor()
  await shot('term')
  await page.keyboard.press('Escape')
  await goto()
  await shot('01-home')
  await page.locator('[title=全站搜索]').tap()
  await page.getByRole('searchbox').fill('词元')
  await page.locator('dialog .entry').first().waitFor()
  await page.waitForLoadState('networkidle')
  await shot('search')
  await page.keyboard.press('Escape')
  await goto(token + '?start=1')
  await page.locator('.prose img').first().tap()
  await page.locator('.pswp__img:not(.pswp__img--placeholder)').waitFor()
  await shot('photo')
  await button('关闭图片').click()
  await page.locator('.pswp').waitFor({ state: 'detached' })
  // Capture the continuous-reading state. A single jump to the bottom
  // may leave the toolbar visible when the viewer restores focus.
  await page.locator('html:not(.locked)').waitFor()
  await settle()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight - innerHeight - 240))
  await settle()
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
  await page.locator('.turns.bar-away').waitFor({ state: 'attached' })
  await shot('end')
  await goto(token + '?start=1')
  await button('阅读设置').tap()
  await button('深色').tap()
  await button('完成').tap()
  await shot('dark')
  await page.setViewportSize({ width: 320, height: 680 })
  await button('阅读设置').tap()
  for (let n = 17; n < 22; n++) await button('A+ 增大字号').tap()
  await button('完成').tap()
  await shot('large-320')
  await page.setViewportSize({ width: 844, height: 390 })
  await button('阅读设置').tap()
  await shot('landscape')
  await button('恢复默认').click()
  await button('完成').click()
  await page.setViewportSize({ width: 390, height: 844 })
  await goto('questions.html')
  await shot('questions')
  await goto('map.html?id=attention')
  await shot('map')
  await goto('missing-page.html')
  await page.waitForLoadState('networkidle')
  await shot('404')
  for (const w of [360, 430, 768, 1440]) {
    await page.setViewportSize({ width: w, height: { 360: 800, 430: 932, 768: 1024, 1440: 900 }[w] })
    await goto('docs/08-RAG与知识库/03-Embedding是什么.html')
    await shot('embedding-' + w)
  }
} finally {
  await browser.close()
  writeFileSync(
    out + '/comparison.json',
    JSON.stringify({ browser: browser.version(), approved, diff }, null, 2)
  )
}
if (diff.length) {
  console.error(diff)
  process.exitCode = 1
}
