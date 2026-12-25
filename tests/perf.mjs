import { chromium } from 'playwright'
import { base } from '../site/env.mjs'
import { writeFileSync } from 'node:fs'

const browser = await chromium.launch({ executablePath: process.env.PW_CHROME })
const config = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN' }
const host = process.env.PREVIEW || 'http://127.0.0.1:4173' + base
const conditions = {
  latency: 80,
  downloadThroughput: (4 * 1e6) / 8,
  uploadThroughput: (1.5 * 1e6) / 8,
  offline: false
}
const report = {
  browser: browser.version(),
  config,
  conditions,
  cpu: 4,
  samples: {},
  medians: {},
  response: {}
}
const token = 'docs/02-聊天Token与上下文/04-Token到底是什么.html'
const paths = { home: '', reader: token, questions: 'questions.html' }
const median = (arr) => [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)]
async function setup() {
  const context = await browser.newContext(config)
  const page = await context.newPage()
  const client = await context.newCDPSession(page)
  await client.send('Network.enable')
  await client.send('Network.setCacheDisabled', { cacheDisabled: true })
  await client.send('Network.emulateNetworkConditions', conditions)
  await client.send('Emulation.setCPUThrottlingRate', { rate: report.cpu })
  return { context, page }
}
async function measure(path) {
  const { page, context } = await setup()
  await page.addInitScript(() => {
    window.metrics = { lcp: 0, cls: 0, long: [], element: '' }
    for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask']) {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.entryType === 'largest-contentful-paint') {
            metrics.lcp = entry.startTime
            metrics.element = entry.element?.nodeName
          } else if (entry.entryType === 'layout-shift' && !entry.hadRecentInput)
            metrics.cls += entry.value
          else if (entry.entryType === 'longtask') metrics.long.push(entry.duration)
        }
      }).observe({ type, buffered: true })
    }
  })
  await page.goto(host + path)
  await page.locator('#app[data-ready]').waitFor()
  if (path === token) await page.locator('.reader[data-ready]').waitFor()
  await page.waitForLoadState('networkidle')
  await page.waitForFunction(() => window.metrics.lcp > 0)
  const data = await page.evaluate(() => {
    const items = performance
      .getEntries()
      .filter((e) => ['resource', 'navigation'].includes(e.entryType))
    return {
      ...metrics,
      requests: items.length,
      bytes: items.reduce((sum, e) => sum + e.transferSize, 0),
      tasks: metrics.long.length,
      resources: items.map((e) => [decodeURI(e.name), e.transferSize, Math.round(e.duration)])
    }
  })
  await context.close()
  return data
}
try {
  for (const [name, path] of Object.entries(paths)) {
    const samples = (report.samples[name] = [])
    for (let i = 0; i < 3; i++) samples.push(await measure(path))
    report.medians[name] = Object.fromEntries(
      ['lcp', 'cls', 'requests', 'bytes', 'tasks'].map((k) => [k, median(samples.map((x) => x[k]))])
    )
    console.log(name, report.medians[name])
  }
  const { page, context } = await setup()
  await page.goto(host + token)
  await page.locator('.reader[data-ready]').waitFor()
  async function action(name, act, check) {
    const t = await page.evaluate(() => performance.now())
    await act()
    await check()
    const end = await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now())))
        )
    )
    report.response[name] = Math.round(end - t)
  }
  await action(
    'directory',
    () => page.locator('.turns button').tap(),
    () => page.locator('.dir-list:visible').first().waitFor()
  )
  await page.locator('.finish').tap()
  await page.locator('.aa').tap()
  await action(
    'font',
    () => page.getByLabel('增大字号').tap(),
    () => page.locator('output').getByText('18').waitFor()
  )
  await page.locator('.finish').tap()
  await action(
    'turn',
    () => page.locator('.turns a').last().tap(),
    () => page.locator('.reader[data-ready] h1').filter({ hasText: 'Embedding' }).waitFor()
  )
  await page.locator('.brand').tap()
  await page.locator('.mast [title=全站搜索]').tap()
  const search = page.getByRole('searchbox')
  await search.waitFor()
  await action(
    'firstSearch',
    () => search.fill('注意力机制'),
    () => page.locator('.entry mark').first().waitFor()
  )
  await action(
    'nextSearch',
    () => search.fill('MCP'),
    () => page.locator('.entry mark').filter({ hasText: 'MCP' }).first().waitFor()
  )
  console.log(report.response)
  await context.close()
} finally {
  await browser.close()
  writeFileSync(process.env.PERF_FILE || '../LLM-101-perf.json', JSON.stringify(report, null, 2))
}
