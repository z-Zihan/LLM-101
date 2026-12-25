import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeIndex, highlights } from '../.vitepress/theme/tools/search.js'
import { indexQuestions } from '../.vitepress/theme/tools/questionIndex.js'
import { matchConcepts, namesOf, neighborhood } from '../.vitepress/theme/tools/concepts.js'

const articles = [
  { id: 'intro', title: '认识模型', path: '/入门.html', topic: 'topic-01' },
  { id: 'token', title: '文本怎么进入模型？', path: '/文字 Token.html', topic: 'topic-02' }
]
const terms = [
  { id: 'group', name: 'Token ID', aliases: ['词元编号'], summary: '表示编号', article: 'token' },
  { id: 'one', name: 'Token', aliases: ['词元', 'token'], summary: '表示离散单位', article: 'token' }
]
const questions = [
  { id: 'q1', question: '词元是什么意思？', concepts: ['one'], answer: 'token', difficulty: 'advanced' },
  { id: 'q2', question: '谁在回答？', concepts: ['intro'], answer: 'intro', difficulty: 'intermediate' },
  { id: 'q3', question: '难题', concepts: ['intro'], answer: null, difficulty: 'beginner' }
]
const search = makeIndex({
  articles,
  questions,
  terms,
  sections: [
    { article: 'intro', title: '词元可以计数吗？', anchor: '计数', text: '测试中文正文无空格' },
    { article: 'intro', title: '另一节', anchor: '另一节', text: '测试中文正文无空格' },
    { article: 'token', title: '第一节', anchor: '一', text: '词元介绍' }
  ]
})

test('精确别名优先于标题包含，合并同页命中，中文正文定位到小节', () => {
  for (const q of ['词元', ' tOkEn ']) {
    const results = search(q)
    assert.equal(results[0].path, '/文字 Token.html?start=1')
    assert.equal(results[1].path, '/glossary.html?id=one')
    assert.equal(results.filter((x) => x.id === 'token').length, 1)
  }
  assert.equal(search('词元是什么意思？')[0].path, '/questions.html?id=q1')
  assert.deepEqual(
    search('中文正文').map((result) => result.path),
    ['/入门.html?start=1#计数']
  )
  assert.deepEqual(search('  '), [])
  assert.deepEqual(search('不存在的词'), [])
})

test('高亮保留原始大小写，不执行标签、正则或替换表达式', () => {
  assert.deepEqual(highlights('ToKen token', 'token'), ['', 'ToKen', ' ', 'token', ''])
  assert.deepEqual(highlights('文<img onerror="x">.*', '.*'), ['文<img onerror="x">', '.*', ''])
  assert.deepEqual(highlights('正文', ''), ['正文'])
})

test('组合筛选与面试范围均基于答案专题，未回答问题仍可搜索', () => {
  const index = indexQuestions(questions, { one: '词元', intro: '模型' }, articles)
  assert.deepEqual(
    index.filter({ q: ' 词元 ', topic: 'topic-02', level: 'advanced' }).map((x) => x.id),
    ['q1']
  )
  assert.equal(index.filter({ q: '模型', topic: 'topic-02' }).length, 0)
  assert.deepEqual(
    index.filter({ level: 'interview' }).map((x) => x.id),
    ['q2', 'q1']
  )
  assert.equal(index.filter({ q: '难题' })[0].answer, null)
})

test('同名别名去重，前置与后续按依赖方向，双向关联不抢占依赖', () => {
  assert.deepEqual(namesOf(terms[1]), ['Token', '词元'])
  assert.equal(matchConcepts(terms, '词元')[0].id, 'one')
  const concepts = ['a', 'b', 'c', 'd'].map((id) => ({ id, prerequisites: [], related: [] }))
  concepts[1].prerequisites = ['a']
  concepts[2].prerequisites = ['b']
  concepts[1].related = ['a', 'c']
  const groups = neighborhood({ concepts, relations: [{ from: 'd', to: 'b' }] }, concepts[1])
  assert.deepEqual(
    groups.map((g) => g.items.map((n) => n.id)),
    [['a'], ['d'], ['c']]
  )
})
