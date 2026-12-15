import type { Listing, Pair } from './types'
import { clean, search, type Filters, type Result } from './search.ts'

export const equivalent = (p: Pair) => Math.round((p.rent + p.deposit * 0.03) * 1000) / 1000

// Compare the same physical supply, counting stated pairs separately from hypothetical conversions.
export function scenarios(data: Listing[], f: Filters) {
  return [
    [0, 0],
    [100, 0],
    [0, 2],
    [100, -3],
    [-100, 3],
  ].flatMap(([d, r]) => {
    const alt = { ...f, deposit: f.deposit + d, rent: f.rent + r }
    if (alt.deposit < 0 || alt.rent < 0) return []
    const { stated, estimate } = search(data, alt)
    return [{ filters: alt, known: stated.length, estimated: estimate.length }]
  })
}
type Point = Pick<Listing, 'lat' | 'lon'>
export function km(a: Point, b: Point) {
  const rad = Math.PI / 180
  const k =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((a.lon - b.lon) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(k))
}
export function nearby(rows: Result[], a: Listing, b: Listing) {
  const groups = new Map<
    string,
    { hood: string; first: number; second: number; known: number; estimated: number }
  >()
  for (const { home, match } of rows) {
    if (match.kind === 'excluded') continue
    let g = groups.get(home.hood)
    if (!g) {
      g = { hood: home.hood, first: km(home, a), second: km(home, b), known: 0, estimated: 0 }
      groups.set(home.hood, g)
    }
    if (match.kind === 'estimate') g.estimated++
    else g.known++
  }
  return [...groups.values()].sort(
    (x, y) => Math.max(x.first, x.second) - Math.max(y.first, y.second) || y.known - x.known,
  )
}

// Return only unambiguous fields for review. A sentence never changes the active filters on its own.
export function intent(text: string, hoods: Listing[]): Partial<Filters> {
  const s = text
    .replace(/[۰-۹٠-٩]/g, (c) => clean(c))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/‌/g, ' ')
  const out: Partial<Filters> = {}
  const bed = s.match(/(?:^|\s|،)(یک|دو|سه|1|2|3)\s*خواب/)
  if (bed) out.beds = Number(bed[1]) || ['', 'یک', 'دو', 'سه'].indexOf(bed[1])
  const range = s.match(/(\d{2,3})\s*تا\s*(\d{2,3})\s*متر/)
  if (range && +range[1] <= +range[2]) {
    out.min = +range[1]
    out.max = +range[2]
  }
  const money = s.replace(/[٬,](?=\d{3})/g, '').replace(/٫/g, '.')
  const d = money.match(
    /(?:^|[\s،])(\d+(?:\.\d+)?)\s*(میلیون|میلیارد)?\s*(?:تومان|تومن)?\s*(?:پیش|ودیعه|رهن)/,
  )
  const r = money.match(/(?:^|[\s،])(\d+(?:\.\d+)?)\s*(?:میلیون)?\s*(?:تومان|تومن)?\s*(?:اجاره|کرایه)/)
  if (!/ریال|یا\s+\d|تبدیل|نمی|نیست|[؟?]/.test(s)) {
    if (d && +d[1] < 100000) out.deposit = +d[1] * (d[2] === 'میلیارد' ? 1000 : 1)
    if (r && +r[1] < 10000) out.rent = +r[1]
    if (/رهن کامل/.test(s) && !r) out.rent = 0
  }
  if (!/بدون|نمی|ندار|نیست|لازم نیست|مهم نیست/.test(s)) {
    if (/آسانسور|اسانسور/.test(s)) out.elevator = true
    if (/پارکینگ/.test(s)) out.parking = true
    if (/انباری/.test(s)) out.storage = true
  }
  const normalized = ' ' + s.replace(/[،,.]/g, ' ').replace(/\s+/g, ' ') + ' '
  const found = hoods.filter((h) => normalized.includes(' ' + h.hood.replace(/‌/g, ' ') + ' '))
  if (found.length === 1) out.hood = found[0].hood
  return out
}
