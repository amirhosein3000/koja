import type { Listing, Match, Pair } from './types'
import { matchBudget } from './match.ts'

export const fmt = (n: number) => n.toLocaleString('fa-IR', { maximumFractionDigits: 3 })
export const clean = (s: string) =>
  s
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\s\u200c,٬]/g, '')
    .replace('٫', '.')
export const pairText = ({ deposit, rent }: Pair) =>
  rent === 0
    ? fmt(deposit) + ' میلیون رهن کامل'
    : fmt(deposit) + ' میلیون پیش و ' + fmt(rent) + ' میلیون اجاره'
export type Filters = Pair & {
  min: number
  max: number
  beds: number
  parking: boolean
  elevator: boolean
  storage: boolean
  hood: string
}
export const defaults: Filters = {
  deposit: 800,
  rent: 20,
  min: 0,
  max: 0,
  beds: 0,
  parking: false,
  elevator: false,
  storage: false,
  hood: '',
}
export type Result = { home: Listing; match: Match }
export type Mode = 'all' | 'stated' | 'estimate' | 'excluded'
export type Order = 'best' | 'rent' | 'deposit' | 'area'
export function physical(h: Listing, f: Filters) {
  return (
    (!f.hood || h.hood === f.hood) &&
    h.area >= f.min &&
    (!f.max || h.area <= f.max) &&
    (!f.beds || (f.beds === 3 ? (h.rooms ?? 0) >= 3 : h.rooms === f.beds)) &&
    (!f.parking || h.parking) &&
    (!f.elevator || h.elevator) &&
    (!f.storage || h.storage)
  )
}
export function search(homes: Listing[], f: Filters) {
  const groups: { [K in Mode]: Result[] } = { all: [], stated: [], estimate: [], excluded: [] }
  for (const home of homes) {
    if (!physical(home, f)) continue
    let match = matchBudget(home, f)
    if (f.beds && home.roomConflict)
      match = { kind: 'excluded', pair: null, reason: 'تعداد اتاق در توضیحات با مشخصات آگهی نمی‌خواند.' }
    if (f.parking && home.tandem)
      match = { kind: 'excluded', pair: null, reason: 'در متن، پارکینگ مزاحم ذکر شده است.' }
    const result = { home, match }
    if (match.kind === 'excluded') {
      if (home.evidence) groups.excluded.push(result)
      continue
    }
    groups.all.push(result)
    groups[match.kind === 'estimate' ? 'estimate' : 'stated'].push(result)
  }
  return groups
}
export function sortResults(rows: Result[], order: Order) {
  const priority = { explicit: 0, direct: 1, estimate: 2, excluded: 3 }
  const amount = (r: Result) => r.match.pair ?? r.home
  return [...rows].sort((a, b) => {
    if (order === 'area' && b.home.area !== a.home.area) return b.home.area - a.home.area
    if (order === 'rent' || order === 'deposit') {
      const d = amount(a)[order] - amount(b)[order]
      if (d !== 0) return d
    }
    return (
      priority[a.match.kind] - priority[b.match.kind] ||
      (a.match.kind === 'excluded'
        ? Number(!!b.home.minDeposit || !!b.home.roomConflict) -
          Number(!!a.home.minDeposit || !!a.home.roomConflict)
        : 0) ||
      Number(!!b.home.evidence) - Number(!!a.home.evidence) ||
      Number(!!a.home.roomConflict || !!a.home.tandem) - Number(!!b.home.roomConflict || !!b.home.tandem) ||
      Math.abs(amount(a).deposit - a.home.deposit) - Math.abs(amount(b).deposit - b.home.deposit) ||
      b.home.year - a.home.year ||
      b.home.area - a.home.area
    )
  })
}
export function alternatives(homes: Listing[], f: Filters, mode: Mode) {
  const changes: [string, Partial<Filters>][] = []
  if (f.hood) changes.push(['همهٔ محله‌های تهران', { hood: '' }])
  if (f.beds) changes.push(['هر تعداد اتاق', { beds: 0 }])
  if (f.parking) changes.push(['بدون شرط پارکینگ', { parking: false }])
  if (f.elevator) changes.push(['بدون شرط آسانسور', { elevator: false }])
  if (f.storage) changes.push(['بدون شرط انباری', { storage: false }])
  if (f.min || f.max) changes.push(['بدون محدودیت متراژ', { min: 0, max: 0 }])
  return changes
    .map(([label, change]) => ({ label, change, count: search(homes, { ...f, ...change })[mode].length }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
}
