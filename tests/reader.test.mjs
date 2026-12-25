import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizePrefs,
  defaults,
  parseRecord,
  mergeRecord,
  positionFor,
  itinerary
} from '../.vitepress/theme/model.js'

test('缺失位置降级到同节、比例，内容缩短不超界', () => {
  const find = (id) => ({ p: 810, h: 740 })[id]
  const record = { pos: 'p', offset: -18, anchor: 'h', percent: 42 }
  assert.equal(positionFor(record, 1200, find), 828)
  assert.equal(positionFor(record, 660, find), 660)
  assert.equal(positionFor({ ...record, pos: 'gone' }, 1200, find), 660)
  assert.equal(
    positionFor(record, 1200, () => null),
    504
  )
  assert.equal(positionFor(null, 0, find), 0)
})
test('旧进度字段迁移和损坏数据隔离', () => {
  assert.equal(parseRecord({ progress: 42 }).percent, 42)
  assert.equal(parseRecord({ percent: 198 }).percent, 100)
  for (const invalid of [null, {}, [], true, { percent: null }, 'bad', { percent: Infinity }])
    assert.equal(parseRecord(invalid), null)
  assert.deepEqual(normalizePrefs({ leading: 3, size: 2, theme: 'pink' }), defaults)
})
test('主线边界、兴趣路线和直接访问的推荐', () => {
  const routes = [
    { id: 'main', ids: ['a', 'b', 'c'] },
    { id: 'study', ids: ['b', 'a'] }
  ]
  assert.equal(itinerary({ id: 'a' }, '', routes).previous, undefined)
  assert.equal(itinerary({ id: 'c' }, 'unknown', routes).next, undefined)
  assert.equal(itinerary({ id: 'b' }, 'study', routes).next, 'a')
  assert.equal(itinerary({ id: 'b' }, 'main', routes).next, 'c')
  assert.equal(itinerary({ id: 'z', next: 'b' }, 'study', routes).next, 'b')
})
test('切页时旧文章的延迟记录不会覆盖新文章，过期写入不会取代新位置', () => {
  let data = mergeRecord({ records: {}, last: '' }, 'second', { time: 200, percent: 55 })
  data = mergeRecord(data, 'first', { time: 100, percent: 40 })
  data = mergeRecord(data, 'second', { time: 150, percent: 0 })
  data = mergeRecord(data, 'related', { time: 350, percent: 88 }, true)
  assert.equal(data.last, 'second')
  assert.equal(data.records.first.percent, 40)
  assert.equal(data.records.second.percent, 55)
  assert.equal(data.records.related.percent, 88)
})
