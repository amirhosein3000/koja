import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { alternatives, defaults, search, sortResults, clean } from '../src/search.ts'
import type { Listing } from '../src/types.ts'
const all: Listing[] = JSON.parse(
  readFileSync(new URL('../public/data/listings.json', import.meta.url), 'utf8'),
)
const specs = { ...defaults, min: 60, max: 90, beds: 2, elevator: true, parking: true }

test('recovered offers lead the budget results with original amounts intact', () => {
  const results = sortResults(search(all, defaults).all, 'best')
  const first = results[0]
  assert.equal(first.home.id, 'gaqzdKHt')
  assert.equal(first.home.rent, 25)
  assert.equal(first.match.kind, 'explicit')
  assert.deepEqual(first.match.pair, { deposit: 400, rent: 20 })
  assert.equal(results[1].home.id, 'gaLPri5_')
})
test('constrained research cohorts lose impossible conversions and mismatched rooms', () => {
  const g = search(all, specs)
  assert.equal(g.stated.length, 77)
  assert.equal(g.estimate.length, 119)
  assert.equal(sortResults(g.estimate, 'best')[0].home.id, 'galH5tHX')
  for (const id of ['gatvoiS4', 'gapntuho']) {
    assert.ok(g.excluded.some((r) => r.home.id === id))
    assert.ok(!g.all.some((r) => r.home.id === id))
  }
  const smaller = search(all, { ...specs, deposit: 600 })
  assert.equal(smaller.stated.length, 39)
  assert.equal(smaller.estimate.length, 60)
})
test('no accepted price exceeds either limit, even with zero monthly rent', () => {
  for (const [deposit, rent] of [
    [1200, 0],
    [0, 20],
    [800, 20],
    [600, 20],
    [900, 6],
    [1500, 15],
  ]) {
    const g = search(all, { ...defaults, deposit, rent })
    assert.equal(g.all.length, g.stated.length + g.estimate.length)
    for (const { match: m } of g.all) assert.ok(m.pair && m.pair.deposit <= deposit && m.pair.rent <= rent)
  }
})
test('relaxations keep both money ceilings and match their preview count', () => {
  const f = { ...specs, hood: 'جمال‌زاده', min: 108, max: 110 }
  const proposals = alternatives(all, f, 'all')
  assert.ok(proposals.length)
  for (const { change, count } of proposals) {
    assert.equal(change.deposit, undefined)
    assert.equal(change.rent, undefined)
    assert.equal(search(all, { ...f, ...change }).all.length, count)
  }
})
test('mixed scripts and spaces normalize to the same search term', () => {
  assert.equal(clean('جمال‌زاده'), clean('جمال زاده'))
  assert.equal(clean('۱٬۲۰٠٫۵'), '1200.5')
})
