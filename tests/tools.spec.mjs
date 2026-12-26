import { test, expect } from '@playwright/test'

async function open(page, path) {
  await page.goto(path)
  await page.locator('#app[data-ready]').waitFor()
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const searchBox = (page) => page.getByRole('searchbox')
const readable = (path) => decodeURIComponent(path)

test('全站搜索按别名定位文章、按题面定位问题，支持中文输入法和键盘', async ({ page }) => {
  await open(page, './')
  await button(page, '全站搜索').click()
  const input = searchBox(page)
  const first = page.locator('.search a.entry').first()
  await expect(input).toBeFocused()
  for (const [q, path] of [
    ['注意力机制', '05-Attention到底是什么'],
    ['Attention', '05-Attention到底是什么'],
    ['上下文窗口', '07-上下文和上下文窗口是什么'],
    ['Token', '04-Token到底是什么'],
    ['词元', '04-Token到底是什么'],
    ['MCP', '01-MCP到底是什么'],
    ['参数量就是训练数据吗？', 'questions.html?id=q-parameter-data-001']
  ]) {
    await input.fill(q)
    await expect.poll(async () => readable(await first.getAttribute('href'))).toContain(path)
    await expect(first.locator('mark').first()).toHaveText(q)
  }
  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
  await expect(input).toBeFocused()
  await input.press('ArrowDown')
  await expect(first).toBeFocused()
  await first.press('ArrowUp')
  await expect(input).toBeFocused()
  await input.press('Enter')
  await expect(page).toHaveURL(/questions\.html\?id=q-parameter-data-001$/)
  await expect(page.locator('.question h2')).toHaveText('参数量就是训练数据吗？')
  const answer = page.getByRole('link', { name: '查看答案' })
  const href = new URL(await answer.getAttribute('href'), page.url())
  await answer.click()
  await expect(page.locator('.prose h1')).toHaveText('参数量和训练数据有什么区别？')
  expect(href.hash).toBeTruthy()
  await expect.poll(() => readable(new URL(page.url()).hash)).toBe(readable(href.hash))
  const heading = page.locator('.prose :is(h2,h3)[id="' + readable(href.hash.slice(1)) + '"]')
  await expect(heading).toBeInViewport()
})

test('答案位于开篇时，即使以前读到文末也从开头显示', async ({ page }) => {
  const path = './questions.html?id=q-hallucination-001'
  const answer = page.locator('.question a')
  await open(page, path)
  await expect(page.locator('.question h2')).toHaveText(['幻觉是啥意思？'])
  await expect(answer).toHaveAttribute('href', /\?start=1$/)
  const article = new URL(await answer.getAttribute('href'), page.url())
  article.search = ''
  await page.goto(article.href)
  await page.locator('.reader[data-ready]').waitFor()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.locator('.prose h1')).not.toBeInViewport()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('llm101:v2:records'))).toBeTruthy()
  await open(page, path)
  await expect(page.locator('.question h2')).toHaveText(['幻觉是啥意思？'])
  await answer.click()
  await page.locator('.reader[data-ready]').waitFor()
  await expect(page.locator('.prose h1')).toHaveText('幻觉是什么？')
  await expect(page.locator('.prose h1')).toBeInViewport()
})

test('搜索无结果可清除，点击小节优先定位对应标题', async ({ page }) => {
  await open(page, './')
  await button(page, '全站搜索').click()
  const input = searchBox(page)
  await input.fill('<img src=x onerror=alert(1)>')
  await expect(page.locator('.tools.search')).toContainText('没有找到结果')
  await expect(page.locator('.search img')).toHaveCount(0)
  await button(page, '清空条件').click()
  await expect(input).toHaveValue('')
  const title = 'Token 是模型词表中的一个离散单元'
  await input.fill(title)
  await page.locator('.search a.entry').first().click()
  const heading = page.locator('.prose h2').filter({ hasText: title })
  await expect(heading).toBeInViewport()
  await expect.poll(() => readable(new URL(page.url()).hash)).toBe('#token-是模型词表中的一个离散单元')
  await expect
    .poll(async () => {
      const y = await heading.evaluate((el) => el.getBoundingClientRect().top)
      return y >= 50 && y < 140
    })
    .toBe(true)
})

test('问题库组合筛选、随机、收藏、答案返回恢复筛选与位置', async ({ page }) => {
  await open(page, 'questions.html')
  const rows = page.locator('.question')
  const level = page.getByLabel('按难度筛选')
  const topic = page.getByLabel('按专题筛选')
  const input = searchBox(page)
  await level.selectOption('advanced')
  await topic.selectOption('topic-03')
  await input.fill('训练')
  await expect(rows.first()).toContainText('高阶')
  expect(await rows.count()).toBeGreaterThan(5)
  for (const q of await rows.all()) {
    await expect(q).toContainText('训练')
    await expect(q).toContainText('高阶')
    expect(readable(await q.locator('a').getAttribute('href'))).toContain('/docs/03-模型原理与训练/')
  }
  await button(page, '随机一题').click()
  await expect(rows).toHaveCount(1)
  await button(page, '收藏问题').click()
  await expect(button(page, '取消收藏问题')).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(rows).toHaveCount(1)
  await button(page, '取消收藏问题').click()
  await expect(button(page, '收藏问题')).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: /返回 \d+ 个问题/ }).click()
  const answer = rows.nth(5).locator('a')
  await answer.evaluate((el) => el.scrollIntoView({ block: 'center' }))
  const initial = await page.evaluate(() => scrollY)
  expect(initial).toBeGreaterThan(0)
  const href = await answer.getAttribute('href')
  await answer.click()
  await expect(page.locator('.prose h1')).toBeVisible()
  expect(readable(page.url())).toContain(readable(href))
  await page.goBack()
  await expect(level).toHaveValue('advanced')
  await expect(topic).toHaveValue('topic-03')
  await expect(input).toHaveValue('训练')
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => scrollY)) - initial))
    .toBeLessThan(12)
  await input.fill('不会有这道题9988')
  await expect(button(page, '随机一题')).toBeDisabled()
  await expect(input).toHaveValue('不会有这道题9988')
  await button(page, '清空条件').click()
  await expect(level).toHaveValue('')
  await expect(topic).toHaveValue('')
  await expect(input).toHaveValue('')
  const old = await rows.count()
  await button(page, '显示更多问题').click()
  expect(await rows.count()).toBeGreaterThan(old)
})

test('同一篇 Token 从专题和原理路线进入，刷新、返回、面试筛选不串线', async ({ page }) => {
  await open(page, 'routes.html')
  await button(page, '专题目录').click()
  await page.getByLabel('跳转专题').selectOption('topic-02')
  const clipped = await page.getByLabel('跳转专题').evaluate((select) => {
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.font = getComputedStyle(select).font
    return ctx.measureText(select.selectedOptions[0].textContent).width > select.clientWidth
  })
  expect(clipped).toBe(false)
  const lesson = page.locator('.study-list a').filter({ hasText: '看文字怎么进入模型' })
  await lesson.click()
  await expect(page).toHaveURL(/route=topic-02/)
  await expect(page.locator('.prose h1')).toContainText('看文字怎么进入模型')
  await page.reload()
  await expect(page.locator('[data-turn]').filter({ hasText: '下一篇' }).first()).toBeVisible()
  expect(
    readable(
      await page.locator('[data-turn]').filter({ hasText: '下一篇' }).first().getAttribute('href')
    )
  ).toContain('07-上下文和上下文窗口是什么')
  await page.goBack()
  await expect(page.getByLabel('跳转专题')).toHaveValue('topic-02')
  await button(page, '兴趣路线').click()
  await page.getByRole('button', { name: /真正弄懂 LLM 内部原理/ }).click()
  await lesson.click()
  await expect(page).toHaveURL(/route=principle/)
  await page.locator('[data-turn]').filter({ hasText: '下一篇' }).first().click()
  await expect(page.locator('.prose h1')).toContainText('预测下一个 Token')
  await expect(page).toHaveURL(/route=principle/)
  await open(page, 'routes.html?tab=interests')
  await page.getByRole('link', { name: /准备大模型岗位面试/ }).click()
  await expect(page.getByLabel('按难度筛选')).toHaveValue('interview')
  await expect(page.locator('.question .meta span:first-child').filter({ hasText: '入门' })).toHaveCount(
    0
  )
})

test('术语别名、释义和详情页，知识地图搜索、依赖、切换视图与展开', async ({ page }) => {
  await open(page, 'glossary.html')
  await searchBox(page).fill('词元')
  const first = page.locator('.tools .entry').first()
  await expect(first.locator('h2')).toHaveText('Token')
  await expect(first).toContainText('离散单元')
  await first.getByRole('link').click()
  await expect(page.locator('.prose h1')).toContainText('看文字怎么进入模型')
  await open(page, 'map.html')
  await searchBox(page).fill('Attention')
  await page.locator('.match').first().click()
  const current = page.locator('.focus-concept h2')
  await expect(current).toHaveText('注意力机制')
  await expect(page.locator('.branch').filter({ hasText: '前置知识' })).toContainText('Token')
  await button(page, '图形').click()
  await page
    .locator('.tree .neighbor')
    .filter({ hasText: /^Token未学/ })
    .first()
    .click()
  await expect(current).toHaveText('Token')
  const more = page.getByRole('button', { name: /展开全部/ }).first()
  const before = await page.locator('.neighbor').count()
  await more.click()
  expect(await page.locator('.neighbor').count()).toBeGreaterThan(before)
  await page.reload()
  await expect(button(page, '图形')).toHaveAttribute('aria-pressed', 'true')
  await expect(current).toHaveText('Token')
  await page.getByRole('link', { name: '阅读对应文章' }).click()
  await expect(page.locator('.prose h1')).toContainText('看文字怎么进入模型')
})

test('搜索结果向下翻动后输入框与清空键仍可触达', async ({ page }) => {
  await open(page, './')
  await button(page, '全站搜索').click()
  const input = searchBox(page)
  await input.fill('Token')
  await page
    .locator('.tools.search a.entry')
    .nth(7)
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  for (const control of [input, button(page, '清空搜索')]) {
    const reachable = await control.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
    })
    expect(reachable).toBe(true)
  }
  await button(page, '清空搜索').tap()
  await expect(input).toHaveValue('')
  await expect(input).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, '全站搜索').click()
  await expect(input).toBeFocused()
})

test.describe('搜索按需加载', () => {
  test.use({ serviceWorkers: 'block' })
  test('正文索引下载中断不影响标题和别名，重试后可搜正文', async ({ page }) => {
    await open(page, './')
    await page.route(/\/sections[.-][^/]+\.json$/, (route) => route.abort(), { times: 1 })
    await button(page, '全站搜索').click()
    await searchBox(page).fill('词元')
    await expect(page.getByRole('alert')).toContainText('正文索引加载失败')
    const result = page.locator('.tools.search a.entry').first()
    await expect(result).toContainText('看文字怎么进入模型')
    await button(page, '重试').click()
    await expect(searchBox(page)).toHaveValue('词元')
    await searchBox(page).fill('模型不能直接拿这串汉字做神经网络计算')
    await expect(result).toContainText('看文字怎么进入模型')
    await expect(result.locator('mark')).toHaveText('模型不能直接拿这串汉字做神经网络计算')
    await expect(page.getByRole('alert')).toHaveCount(0)
  })
})
