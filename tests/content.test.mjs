import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createMarkdownRenderer } from 'vitepress'
import {
  articleId,
  glossary,
  mainPath,
  parser,
  prepareArticle,
  publicQuestions,
  recommendations,
  target,
  validateOrder
} from '../site/content-model.mjs'
import { articleSections, destination, installReader, slugify, termIndex } from '../site/markdown.mjs'
import { makeIndex } from '../.vitepress/theme/tools/search.js'

const token = 'docs/02-聊天/04-Token.md'
const embedding = 'docs/08-检索/03-Embedding.md'
const context = 'docs/02-聊天/07-上下文.md'

test('同一篇中的多个概念只占一步，保留跨专题先后顺序，拒绝无效映射', () => {
  const concepts = [
    { id: 'context', path: context },
    { id: 'text', path: token },
    { id: 'embedding', path: embedding },
    { id: 'token', path: token }
  ]
  const main_path = ['text', 'token', 'embedding', 'context']
  assert.deepEqual(mainPath({ concepts, main_path }), [token, embedding, context])
  assert.throws(() => mainPath({ concepts, main_path: ['token', 'missing'] }), /知识网络.yml.*missing/)
  assert.throws(() => mainPath({ concepts: [...concepts, concepts[0]], main_path }), /重复.*context/)
  const list =
    '## 主学习路线\n1. [文字](./' +
    token +
    ')\n2. [向量](./' +
    embedding +
    ')\n3. [上下文](./' +
    context +
    ')'
  const pages = new Map([
    [token, '> 课程导航：起点 · 第 1 / 3 篇 · [下一篇](../08-检索/03-Embedding.md)'],
    [
      embedding,
      '> 课程导航：[上一篇](../02-聊天/04-Token.md) · 第 2 / 3 篇 · [下一篇](../02-聊天/07-上下文.md)'
    ],
    [context, '> 课程导航：[上一篇](../08-检索/03-Embedding.md) · 第 3 / 3 篇 · 主路线结束']
  ])
  validateOrder(list, [token, embedding, context], (f) => pages.get(f))
  assert.throws(
    () => validateOrder(list, [token, context, embedding], (f) => pages.get(f)),
    /04-Token.*课程导航/
  )
  assert.throws(
    () =>
      validateOrder(list.replace(embedding, context), [token, embedding, context], (f) => pages.get(f)),
    /知识网络.md 第 2 篇/
  )
})

test('拓展文章的前置、后续保持独立，不能用专题序号覆盖推荐', () => {
  const nav = '> 所属专题：知识库 · 前置：[Embedding](./03-Embedding.md) · 后续：[检索](./08-检索.md)'
  assert.deepEqual(recommendations('docs/08-检索/05-向量数据库.md', nav), {
    previous: embedding,
    next: 'docs/08-检索/08-检索.md'
  })
  const out = prepareArticle(
    '# 资料\n\n' + nav + '\n>\n> 课程导航：编号\n\n示例\n\n```text\n> 课程导航：保留\n```'
  )
  assert.match(out, /前置：\[Embedding\]/)
  assert.match(out, /课程导航：保留/)
  assert.doesNotMatch(out, /课程导航：编号/)
  assert.equal(articleId('docs/05-A/01-课程.md'), articleId('docs/06-B/11-课程.md'))
})

test('兼容中文、空格、编码路径、README、专题与跨页锚点', () => {
  const href = '../03-原理/01-%E4%B8%AD%E6%96%87%20Token.md#%E5%88%86%E8%AF%8D'
  assert.equal(target(token, href), 'docs/03-原理/01-中文 Token.md')
  assert.equal(destination(token, href), '/docs/03-原理/01-中文 Token.md#分词')
  assert.equal(destination(token, '../../README.md#主学习路线'), '/routes.md')
  assert.equal(destination(token, '../../知识网络.md'), '/map.md')
  assert.equal(destination(token, '../../真实问题矩阵.md#高阶问题'), '/questions.md?level=advanced')
  assert.equal(destination(token, '../03-原理/'), '/routes.md?route=topic-03')
})

test('只输出公开问题字段，规划中问题不生成答案，已回答问题必须有有效路径', () => {
  const row = {
    id: 'q',
    question: '问题？',
    status: 'planned',
    difficulty: 'beginner',
    concepts: ['text']
  }
  const privateFields = { cluster: 'secret', priority: 'medium', source_url: 'hidden', author: 'secret' }
  const lookup = () => {
    throw Error('无效路径')
  }
  const [publicRow] = publicQuestions([{ ...row, ...privateFields }], lookup, () => {})
  assert.deepEqual(publicRow, { ...row, answer: null })
  assert.throws(() => publicQuestions([{ ...row, status: 'answered' }], lookup, () => {}), /q 缺少答案/)
  assert.throws(
    () => publicQuestions([{ ...row, status: 'answered', answer_path: 'bad.md' }], lookup, () => {}),
    /无效路径/
  )
  assert.throws(
    () => publicQuestions([{ ...row, question: { source_url: 'hidden' } }], lookup, () => {}),
    /公开字段类型/
  )
})

test('答案精确匹配二三级源标题，VitePress 与 GitHub 分别去重，拒绝无效或歧义定位', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'llm101-answer-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const source = [
    '# 真实篇名',
    '## A / B？',
    '~~~~text',
    '### A / B！',
    '~~~~',
    '### A / B！',
    '#### 四级',
    '## 重复',
    '### 重复'
  ].join('\n')
  const headings = new Map()
  articleSections('doc', parser.parse(source, {}), headings)
  const article = () => ({ id: 'doc' })
  const row = {
    id: 'q-example',
    question: '怎样找到答案？',
    difficulty: 'beginner',
    concepts: ['a'],
    status: 'answered',
    answer_path: 'lesson.md'
  }
  const resolveQuestion = (answer_section) =>
    publicQuestions([{ ...row, answer_section }], article, () => {}, new Map([['doc', headings]]))[0]
  assert.equal(resolveQuestion().answer, 'doc')
  assert.equal(resolveQuestion().anchor, undefined)
  const { anchor } = resolveQuestion('A / B！')
  assert.equal(anchor, 'a-b-1')
  for (const title of ['真实篇名', '四级', 'A / B']) {
    assert.throws(() => resolveQuestion(title), /q-example.*未找到/)
  }
  assert.throws(() => resolveQuestion('重复'), /q-example.*同名/)

  const write = (file, value) => writeFileSync(join(dir, file), value)
  const run = (name) =>
    execFileSync('python3', ['scripts/' + name + '.py'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  cpSync('scripts', join(dir, 'scripts'), { recursive: true })
  write(row.answer_path, source)
  write(
    '知识网络.yml',
    'concepts:\n  - id: a\n    name: 例子\n    summary: 示例\n    group: Memory\n' +
      '    path: lesson.md\n    questions: ["q-example", "q-old"]\n'
  )
  function bank(title) {
    const item = (id) =>
      '  - id: ' +
      id +
      '\n    question: 怎样找到答案？\n    concepts: ["a"]\n' +
      '    difficulty: beginner\n    status: answered\n    priority: high\n' +
      '    answer_path: lesson.md\n    cluster: sample\n'
    write(
      '真实问题库.yml',
      'questions:\n' + item(row.id) + '    answer_section: ' + title + '\n' + item('q-old')
    )
  }
  bank('A / B！')
  run('check_questions')
  run('build_question_matrix')
  run('build_knowledge_graph')
  const matrix = readFileSync(join(dir, '真实问题矩阵.md'), 'utf8')
  assert.match(matrix, /\*\*1\*\* 篇答案文章/)
  assert.match(matrix, /### 真实篇名/)
  assert.equal(matrix.match(/lesson\.md#a--b-1/g).length, 2)
  assert.match(matrix, /\[查看回答\]\(\.\/lesson\.md\)/)
  assert.match(readFileSync(join(dir, '知识网络.md'), 'utf8'), /lesson\.md#a--b-1/)
  for (const title of ['重复', '不存在', '四级']) {
    bank(title)
    assert.throws(
      () => run('check_questions'),
      (e) => e.stdout.includes('q-example') && e.stdout.includes(title)
    )
  }
})

test('同一概念涵盖多个术语，分别保留定义和别名，遇到歧义不标注', () => {
  const entries = ['剪枝', '量化'].map(
    (name, i) =>
      '### ' +
      name +
      '\n\n中文：' +
      name +
      '\n\n一句话：释义' +
      i +
      '\n\n主页面：[资料](./docs/01-压缩.md)\n'
  )
  const terms = glossary(
    entries.join('\n'),
    [
      {
        id: 'compression',
        name: '模型压缩',
        aliases: ['剪枝', '量化', '压缩'],
        summary: '概览',
        article: 'page'
      }
    ],
    () => ({ id: 'page' })
  )
  assert.deepEqual(
    terms.map((t) => t.summary),
    ['释义0', '释义1', '概览']
  )
  const index = termIndex([
    { id: 'first', name: '别名', aliases: [] },
    { id: 'second', name: '另一条', aliases: ['别名'] }
  ])
  assert.equal(index.regex.test('别名'), false)
})

test('真实 VitePress 渲染器保留重复小节、术语边界和代码示例，子目录只拼接一次', async () => {
  const index = termIndex([
    { id: 't', name: 'Token', aliases: ['词元'] },
    { id: 'i', name: 'Token ID', aliases: [] }
  ])
  const base = '/llm-101/'
  const md = await createMarkdownRenderer(
    process.cwd(),
    {
      anchor: { slugify },
      config: (md) => installReader(md, index, { 'assets/diagrams/a b.png': { width: 160, height: 68 } })
    },
    base
  )
  const source =
    '# Token\n\n## 一样？\n\n`Token` **Token** [Token](./04-Token.md) Tokenizer Token ID 词元 Token\n\n## 一样？\n\n![示例](../../assets/diagrams/a%20b.png)\n\n```text\n[Token](./bad.md)\n```'
  const html = md.render(source, { relativePath: token })
  const duplicate = '## A / B？\n\n### A / B！'
  const headings = new Map()
  articleSections('doc', parser.parse(duplicate, {}), headings)
  const rendered = md.render(duplicate, { relativePath: token })
  assert.ok(rendered.includes('<h3 id="' + headings.get('A / B！') + '"'))
  assert.match(html, /href="\/llm-101\/docs\/02-聊天\/04-Token.html"/)
  assert.match(html, /src="\/assets\/diagrams\/a b.png"[^>]+width="160" height="68"/)
  assert.deepEqual(
    [...html.matchAll(/data-term="(.)"[^>]*>([^<]+)/g)].map((m) => m.slice(1)),
    [
      ['i', 'Token ID'],
      ['t', '词元']
    ]
  )
  assert.match(html, /\[Token\]\(\.\/bad.md\)/)
  assert.match(html, /<h2 id="一样-1"/)
  assert.deepEqual(
    articleSections('a', parser.parse(source, {})).map((s) => s.anchor),
    ['token', '一样', '一样-1']
  )
  const positions = (h) => [...h.matchAll(/data-pos="([^"]+)"/g)].map((m) => m[1])
  const first = positions(html)
  const inserted = positions(
    md.render(source.replace('## 一样？', '新段落\n\n## 一样？'), { relativePath: token })
  )
  assert.ok(first.length >= 5)
  assert.equal(new Set(first).size, first.length)
  assert.ok(first.every((k) => inserted.includes(k)))
})

// A temporary copy, never the active checkout. The extra page exercises both
// the original Python content checks and the site generator before removal.
test('新增教学页、配图和知识数据自动进入专题、搜索与推荐；重建可重复且无旧产物', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'llm101-content-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const at = (file) => join(dir, file)
  const read = (file) => readFileSync(at(file), 'utf8')
  for (const file of [
    'README.md',
    '知识网络.yml',
    '真实问题库.yml',
    '术语表.md',
    '内容地图.md',
    '文章模板.md',
    '排版规范.md',
    'docs',
    'history',
    'assets',
    'scripts',
    '.gitignore',
    'deploy',
    '.github'
  ]) {
    if (existsSync(file)) cpSync(file, at(file), { recursive: true })
  }
  const file = 'docs/02-聊天Token与上下文/99-临时 课堂.md'
  const image = 'assets/diagrams/fixture.png'
  const sample =
    '# 临时课堂\n\n> 所属专题：文字 · 前置：[Token](./04-Token到底是什么.md) · 后续：[上下文](./07-上下文和上下文窗口是什么.md)\n\n## 课堂练习\n\n补充一段「样本自动收录」测试文字。\n\n![图](../../assets/diagrams/fixture.png)\n'
  writeFileSync(at(file), sample)
  copyFileSync(at('assets/diagrams/02-token-context/token-bpe-embedding.png'), at(image))
  const prior = read('知识网络.yml')
  const node = `  - id: fixture-lesson
    name: 课堂练习
    path: ${file}
    aliases: ["临时课堂别名"]
    level: Appendix
    path_type: Optional
    group: 推理与Token
    summary: 临时加入的课堂练习。
    prerequisites: ["token"]
    related: ["context"]
    questions: []

relations:
  - from: token
    relation: 练习拆分
    to: fixture-lesson`
  writeFileSync(at('知识网络.yml'), prior.replace(/^relations:$/m, node))
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' })
  run('git', 'init', '-q')
  assert.match(run('bash', 'scripts/check_all.sh'), /全部自动检查通过/)
  rmSync(at('.git'), { recursive: true })
  const generate = () => run(process.execPath, resolve('site/content.mjs'))
  const load = (name) => JSON.parse(read('.site/data/' + name + '.json'))
  writeFileSync(at('history/99-内部归档.md'), '# 不发布的维护归档')
  generate()
  assert.ok(!existsSync(at('.site/history/99-内部归档.md')))
  assert.ok(!read('.site/data/sections.json').includes('知识网络.yml'))
  const { articles, routes } = load('catalog')
  const current = articles.find((a) => a.title === '临时课堂')
  assert.equal(current.path, '/docs/02-聊天Token与上下文/99-临时 课堂.html')
  assert.ok(routes.find((r) => r.id === 'topic-02').ids.includes(current.id))
  assert.match(articles.find((a) => a.id === current.next).title, /上下文窗口/)
  assert.ok(existsSync(at('.site/public/' + image)))
  assert.ok(load('graph').relations.some((r) => r.from === 'token' && r.to === 'fixture-lesson'))
  const search = makeIndex({
    articles,
    terms: load('terms'),
    questions: load('questions'),
    sections: load('sections')
  })
  assert.equal(search('样本自动收录')[0].path, current.path + '?start=1#课堂练习')
  assert.equal(search('临时课堂别名')[0].id, current.id)
  const snapshot = read('.site/data/catalog.json')
  generate()
  assert.equal(read('.site/data/catalog.json'), snapshot)
  rmSync(at(image))
  assert.throws(generate, /临时 课堂.md.*图片无效.*fixture.png/)
  rmSync(at(file))
  writeFileSync(at('知识网络.yml'), prior)
  generate()
  assert.ok(!existsSync(at('.site/public/' + image)))
  assert.ok(!existsSync(at('.site/' + file)))
  assert.ok(!load('sections').some((s) => s.article === current.id))
})

test('正文提示保留明确术语，不把日常用语或其他领域同名词错标成模型概念', () => {
  const terms = [
    { id: 'parameter', name: '参数', aliases: ['权重', '模型参数'] },
    { id: 'temperature', name: 'Temperature', aliases: ['温度', '采样温度'] },
    { id: 'qkv', name: 'QKV', aliases: ['查询'] },
    { id: 'top-k', name: 'Top-k Sampling', aliases: ['Top-k'] },
    { id: 'distributed', name: '分布式训练', aliases: ['ZeRO'] }
  ]
  const { regex } = termIndex(terms)
  const prose =
    '用查询工具的参数获取温度，检索 Top-k，Zero-shot。注意力权重。模型参数、采样温度、Top-k Sampling 和 QKV'
  assert.deepEqual(prose.match(regex), ['模型参数', '采样温度', 'Top-k Sampling', 'QKV'])
  assert.ok(terms[4].aliases.includes('ZeRO'))
})

test('扩展概念同样检查前置循环和路线标记，双向关联不影响通过', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'llm101-graph-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  cpSync('scripts', join(dir, 'scripts'), { recursive: true })
  writeFileSync(join(dir, 'lesson.md'), '# 示例\n')
  const check = (deps, category = 'Extended') => {
    const node = (id, other, prerequisites) =>
      [
        '  - id: ' + id,
        '    name: ' + id,
        '    path: lesson.md',
        '    aliases: []',
        '    level: Advanced',
        '    path_type: ' + category,
        '    summary: 示例',
        '    prerequisites: ' + JSON.stringify(prerequisites),
        '    related: ' + JSON.stringify([other]),
        '    questions: []'
      ].join('\n')
    writeFileSync(
      join(dir, '知识网络.yml'),
      [
        'extended_path:',
        '  - a',
        '  - b',
        'concepts:',
        node('a', 'b', deps),
        node('b', 'a', ['a']),
        'relations:',
        '  - from: a',
        '    to: b',
        '    relation: 是前置'
      ].join('\n')
    )
    return execFileSync('python3', ['scripts/check_concepts.py'], {
      cwd: dir,
      stdio: 'pipe',
      encoding: 'utf8'
    })
  }
  assert.match(check([]), /概念检查通过/)
  assert.throws(
    () => check(['b']),
    (e) => e.stdout.includes('前置知识循环：a → b → a')
  )
  assert.throws(
    () => check([], 'Optional'),
    (e) => e.stdout.includes('标记不一致')
  )
})
