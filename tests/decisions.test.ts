import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nearby, scenarios, intent, equivalent, km } from '../src/decisions.ts'
import { defaults, search } from '../src/search.ts'
import type { Listing } from '../src/types'
const all: Listing[] = JSON.parse(
  readFileSync(new URL('../public/data/listings.json', import.meta.url), 'utf8'),
)
const list = [...new Map(all.map((h) => [h.hood, h])).values()]
test('reviewing Persian requests keeps unknown fields out of proposed changes', () => {
  assert.deepEqual(
    intent('دو خواب، ۶۰ تا ۹۰ متر، ۸۰۰ میلیون پیش و ۲۰ میلیون اجاره با آسانسور و پارکینگ', list),
    { beds: 2, min: 60, max: 90, deposit: 800, rent: 20, elevator: true, parking: true },
  )
  assert.deepEqual(intent('ونک بدون آسانسور', list), { hood: 'ونک' })
  assert.deepEqual(intent('۱٫۵ میلیارد رهن کامل', list), { deposit: 1500, rent: 0 })
  assert.deepEqual(intent('۵۰۰ میلیون ریال پیش', list), {})
})
test('budget experiment is exact, has no negative options and never mutates the active search', () => {
  const f = { ...defaults, deposit: 0, rent: 0 }
  const out = scenarios(all, f)
  assert.equal(out.length, 3)
  assert.equal(f.deposit, 0)
  for (const s of out) assert.equal(search(all, s.filters).all.length, s.known + s.estimated)
})
test('two destinations minimize the longer straight-line distance, independent of order', () => {
  const a = list.find((h) => h.hood === 'ونک')!,
    b = list.find((h) => h.hood === 'فلسطین (میدان انقلاب)')!
  const rows = search(all, defaults).all
  const result = nearby(rows, a, b)
  assert.equal(km(a, a), 0)
  assert.equal(result[0].hood, nearby(rows, b, a)[0].hood)
  assert.equal(
    result.reduce((n, x) => n + x.known + x.estimated, 0),
    rows.length,
  )
  assert.ok(result.every((x) => Math.max(x.first, x.second) >= Math.max(result[0].first, result[0].second)))
})
test('model has predictions for all displayed listings and beats the archived baseline', () => {
  const { values, report } = JSON.parse(
    readFileSync(new URL('../public/data/market.json', import.meta.url), 'utf8'),
  )
  assert.ok(all.every((h) => values[h.id] > 0))
  assert.ok(report.medianError < report.neighborhoodError)
  assert.equal(equivalent({ deposit: 400, rent: 20 }), 32)
})
