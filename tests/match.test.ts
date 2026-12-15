import test from 'node:test'
import assert from 'node:assert/strict'
import { matchBudget } from '../src/match.ts'
import type { Listing } from '../src/types.ts'

const listing = (changes: Partial<Listing> = {}): Listing => ({
  id: 'test',
  hood: 'مجیدیه',
  lat: 35.7,
  lon: 51.4,
  area: 60,
  rooms: 2,
  floor: 1,
  year: 1400,
  elevator: true,
  parking: true,
  storage: true,
  convertible: true,
  deposit: 700,
  rent: 21,
  ...changes,
})
const budget = { deposit: 800, rent: 20 }

test('published pair wins when both ceilings are met', () => {
  const result = matchBudget(listing({ deposit: 800, rent: 20, blocked: true }), budget)
  assert.equal(result.kind, 'direct')
  assert.deepEqual(result.pair, budget)
})

test('stated alternatives stand independently of the assumed rate', () => {
  const result = matchBudget(
    listing({ deposit: 250, rent: 25, convertible: false, offers: [{ deposit: 400, rent: 20 }] }),
    budget,
  )
  assert.equal(result.kind, 'explicit')
  assert.deepEqual(result.pair, { deposit: 400, rent: 20 })
})

test('Majidiyeh uses the budget deposit for its estimated pair', () => {
  const result = matchBudget(listing({ minDeposit: 700, maxDeposit: 1400 }), budget)
  assert.equal(result.kind, 'estimate')
  assert.deepEqual(result.pair, { deposit: 800, rent: 18 })
})

test('Soleymani minimum prevents an otherwise affordable calculation', () => {
  const result = matchBudget(listing({ deposit: 1100, rent: 0, minDeposit: 900 }), budget)
  assert.equal(result.kind, 'excluded')
  assert.equal(result.pair, null)
})

test('conversion requires permission and respects the maximum', () => {
  assert.equal(matchBudget(listing({ blocked: true }), budget).kind, 'excluded')
  assert.equal(matchBudget(listing({ convertible: false }), budget).kind, 'excluded')
  assert.deepEqual(matchBudget(listing({ maxDeposit: 750 }), budget).pair, { deposit: 750, rent: 19.5 })
  assert.equal(matchBudget(listing({ maxDeposit: 720 }), budget).kind, 'excluded')
})

test('no negative rent when the deposit ceiling exceeds the zero-rent point', () => {
  assert.deepEqual(matchBudget(listing({ deposit: 700, rent: 3 }), { deposit: 1000, rent: 0 }).pair, {
    deposit: 800,
    rent: 0,
  })
})

test('rent ceiling and deposit ceiling are both enforced', () => {
  assert.equal(matchBudget(listing(), { deposit: 710, rent: 20 }).kind, 'excluded')
  assert.equal(matchBudget(listing({ deposit: 900, rent: 20 }), budget).kind, 'excluded')
  assert.deepEqual(matchBudget(listing({ deposit: 900, rent: 17 }), budget).pair, { deposit: 800, rent: 20 })
})

test('invalid inputs and bounds cannot produce an estimate', () => {
  assert.equal(matchBudget(listing(), budget, 0).kind, 'excluded')
  assert.equal(matchBudget(listing({ minDeposit: 900, maxDeposit: 800 }), budget).kind, 'excluded')
  assert.equal(matchBudget(listing(), { deposit: -1, rent: 20 }).kind, 'excluded')
  assert.equal(matchBudget(listing({ rent: NaN }), budget).kind, 'excluded')
})
