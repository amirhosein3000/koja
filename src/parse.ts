import type { Facts, Pair } from './types.ts'

// Keep normalization length-preserving so evidence can be sliced from the input.
function normalize(text: string): string {
  return text
    .replace(/[۰-۹٠-٩]/g, (c) =>
      String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(c) : '٠١٢٣٤٥٦٧٨٩'.indexOf(c)),
    )
    .replace(/ي|ى/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d\u00a0]/g, ' ')
    .replace(/٬/g, ',')
    .replace(/٫/g, '.')
}

const depositLabel = '(?:ودیعه|رهن|پیش(?:[ ]*پرداخت)?)'
const rentLabel = '(?:اجاره(?:[ ]*بها)?|کرایه)'
const number = '(?<![\\d.,/+−-])\\d+(?:,\\d{3})*(?:[./]\\d+)?(?![\\d.,/])'
const unit = '(?:میلیارد|میلیون|م(?![\\u0600-\\u06ff])|تومان|تومن|ریال)'
const money = (key: string) =>
  `(?<${key}n>${number})\\s*(?<${key}u>${unit})?(?:\\s*و\\s*(?<${key}th>${number})\\s*هزار)?(?:\\s*(?<${key}c>تومان|تومن|ریال))?`
const gap = '[\\s،,؛;+]*(?:و|با|بعلاوه|به علاوه)?[\\s،,؛;+]*'
const labelGap = '\\s*(?:به مبلغ|مبلغ|ماهیانه|ماهانه|ماهی|:|=)?\\s*'

type Amount = { n: number; unit?: string; thousands?: number; currency?: string }
function amount(raw: string, unitName?: string, thousands?: string, currency?: string): Amount | null {
  // Commas are accepted only as groups of three by the token grammar.
  const n = Number(raw.replace(/,/g, '').replace('/', '.'))
  if (!Number.isFinite(n) || n < 0) return null
  const th = thousands === undefined ? undefined : Number(thousands.replace(/,/g, '').replace('/', '.'))
  if (th !== undefined && (!Number.isFinite(th) || th < 0)) return null
  return { n, unit: unitName, thousands: th, currency }
}
function inMillions(a: Amount, other: Amount): number | null {
  if (a.unit === 'میلیون' || a.unit === 'م' || a.unit === 'میلیارد') {
    const millions = a.n * (a.unit === 'میلیارد' ? 1000 : 1) + (a.thousands ?? 0) / 1000
    return a.currency === 'ریال' ? millions / 10 : millions
  }
  if (a.thousands !== undefined) return null
  if (a.unit === 'تومان' || a.unit === 'تومن') return a.n === 0 || a.n >= 10_000 ? a.n / 1_000_000 : null
  if (a.unit === 'ریال') return a.n === 0 || a.n >= 100_000 ? a.n / 10_000_000 : null
  if (a.n === 0) return 0
  // A shared «میلیون» is common in «۲۵۰ پیش و ۲۵ میلیون اجاره».
  if (a.n < 10_000 && other.unit === 'میلیون' && other.currency !== 'ریال') return a.n
  return null
}

function excerpt(original: string, start: number, end: number): string {
  let left = start,
    right = end
  while (left > 0 && start - left < 45 && !/[\n.!؟؛;]/.test(original[left - 1])) left--
  if (left > 0 && !/\s/.test(original[left - 1])) {
    while (left < start && !/\s/.test(original[left])) left++
  }
  while (right < original.length && right - end < 35 && !/[\n.!؟؛;]/.test(original[right])) right++
  if (right < original.length && !/\s/.test(original[right])) {
    while (right > end && !/\s/.test(original[right - 1])) right--
  }
  return original.slice(left, right).trim().slice(0, 240)
}

export function parseListing(text: string): Facts {
  const t = normalize(text)
  const facts: Facts = {}
  let evidenceRange: [number, number] | undefined
  const record = (start: number, end: number) => {
    if (!evidenceRange) evidenceRange = [start, end]
    else {
      const left = Math.min(evidenceRange[0], start),
        right = Math.max(evidenceRange[1], end)
      if (right - left <= 190) evidenceRange = [left, right]
    }
  }

  // A negative conversion statement prevents treating other amounts as conversion offers.
  const blocked =
    /(?:غیر\s*قابل\s*تبدیل|قابل\s*تبدیل\s*(?:نیست|نیس|نمی\s*(?:باشد|شود|شه|شوده))|قابل\s*تبدیل\s*به[^\n؛;.!؟]{1,80}?(?:نیست|نمی\s*(?:باشد|شود|شه))|تبدیل\s*(?:ندارد|نداره|ممنوع|نمی\s*(?:شود|شه))|عدم\s*تبدیل)/.exec(
      t,
    )
  if (blocked) {
    facts.blocked = true
    record(blocked.index, blocked.index + blocked[0].length)
  }

  const tandemPattern =
    /(?:پارکینگ\s*(?:از نوع\s*)?مزاحم|پارکینگ\s*(?:مستقل|بدون مزاحمت)\s*(?:نیست|ندارد)|پارکینگ\s*مشترک)/g
  for (const m of t.matchAll(tandemPattern)) {
    if (/^\s*(?:نیست|ندارد|نداره|نمی\s*باشد)/.test(t.slice(m.index! + m[0].length))) continue
    facts.tandem = true
    record(m.index!, m.index! + m[0].length)
    break
  }
  const room =
    /(?:تک|یک|۱|1)\s*(?:خوابه?|اتاق(?:\s*خواب)?)\s*(?:است|هست|می\s*باشد|فعلی)?[\s،,]*(?:و\s*)?(?:با\s*)?(?:قابلیت|امکان|قابل|پتانسیل)\s*(?:تبدیل\s*(?:به|شدن)?\s*)?(?:دو|۲|2)\s*(?:خوابه?|اتاق(?:\s*خواب)?)/.exec(
      t,
    ) ??
    /(?:یک|۱|1)\s*(?:خوابه?|اتاق\s*خواب)[^\n،,؛;]{0,20}(?:دو|۲|2)\s*(?:خوابه?|اتاق\s*خواب)\s*(?:نیست|نمی\s*باشد)/.exec(
      t,
    ) ??
    /(?:دو|۲|2)\s*(?:خوابه?|اتاق\s*خواب)\s*(?:نیست|نمی\s*باشد)/.exec(t)
  if (room) {
    facts.roomConflict = true
    record(room.index, room.index + room[0].length)
  }

  // Bounds require an explicit lower/upper marker and a deposit label.
  const boundPatterns: [keyof Pick<Facts, 'minDeposit' | 'maxDeposit'>, string][] = [
    ['minDeposit', '(?:حداقل|کمترین|کف)'],
    ['maxDeposit', '(?:حداکثر|بیشترین|سقف)'],
  ]
  for (const [key, marker] of boundPatterns) {
    const patterns = [
      `${marker}\\s*${depositLabel}${labelGap}${money('b')}`,
      `${marker}\\s*${money('b')}\\s*${depositLabel}`,
      `${depositLabel}\\s*${marker}\\s*${money('b')}`,
    ]
    for (const pattern of patterns) {
      const m = new RegExp(pattern).exec(t)
      if (!m?.groups || /^\s*(?:نیست|نمی\s*باشد)/.test(t.slice(m.index + m[0].length))) continue
      const a = amount(m.groups.bn, m.groups.bu, m.groups.bth, m.groups.bc)
      const value = a && inMillions(a, { n: 0 })
      if (value !== null && value !== undefined) {
        facts[key] = value
        record(m.index, m.index + m[0].length)
        break
      }
    }
  }
  // An explicit range such as «ودیعه از ۹۰۰ تا ۱۱۰۰ میلیون».
  const range = new RegExp(
    `${depositLabel}\\s*(?:از|بین)\\s*(${number})\\s*(?:تا|و)\\s*(${number})\\s*(${unit})`,
  ).exec(t)
  if (range) {
    const low = amount(range[1], range[3]),
      high = amount(range[2], range[3])
    const min = low && inMillions(low, { n: 0 }),
      max = high && inMillions(high, { n: 0 })
    if (min !== null && max !== null && min <= max) {
      facts.minDeposit = min
      facts.maxDeposit = max
      record(range.index, range.index + range[0].length)
    }
  }

  if (!facts.blocked) {
    const entities = (kind: 'd' | 'r', first: boolean) => {
      const label = kind === 'd' ? depositLabel : rentLabel
      return first ? `${label}${labelGap}${money(kind)}` : `${money(kind)}\\s*${label}`
    }
    const offers: Pair[] = []
    const found: { index: number; end: number; pair: Pair }[] = []
    const collect = (m: RegExpMatchArray, conversionEndpoint = false) => {
      const g = m.groups!
      const d = amount(g.dn, g.du, g.dth, g.dc),
        r = amount(g.rn, g.ru, g.rth, g.rc)
      if (!d || !r) return
      let deposit = inMillions(d, r),
        rent = inMillions(r, d)
      const before = t.slice(Math.max(0, m.index! - 60), m.index!)
      const after = t.slice(m.index! + m[0].length, m.index! + m[0].length + 60)
      // Rental shorthand is only scaled when both labels follow «قابل تبدیل تا».
      if (
        !d.unit &&
        !r.unit &&
        conversionEndpoint &&
        /قابل\s*تبدیل\s*تا\s*$/.test(before) &&
        d.n >= 100 &&
        d.n <= 10_000 &&
        r.n > 0 &&
        r.n <= 1000
      ) {
        deposit = d.n
        rent = r.n
      }
      if (deposit === null || rent === null) return
      // Reject negated, hypothetical and question-form amounts.
      const clauseBefore = before.split(/[\n.!؟?؛;]/).at(-1) ?? ''
      const clauseAfter = after.split(/[\n.!؛;]/)[0]
      if (
        /(?:نه|بدون|حداقل|حداکثر|کف|سقف|اگر|مثلا|مثلاً)\s*$/.test(before) ||
        /(?:^|\s)(?:آیا|آیا میشود|آیا می‌شود)\s/.test(clauseBefore) ||
        /^\s*(?:نیست|نیس|ندار|نمی\s*(?:باشد|شود|شه|پذیر|دهم|دیم)|(?:را|رو)\s*قبول|قبول\s*(?:نیست|ندار|نمی)|امکان\s*پذیر\s*نیست|مقدور\s*نیست)/.test(
          after,
        ) ||
        /[؟?]/.test(clauseAfter)
      )
        return
      found.push({ index: m.index!, end: m.index! + m[0].length, pair: { deposit, rent } })
    }
    for (const order of [
      ['d', 'r'],
      ['r', 'd'],
    ] as const) {
      for (const first of [true, false])
        for (const second of [true, false]) {
          const pattern = new RegExp(`${entities(order[0], first)}${gap}${entities(order[1], second)}`, 'g')
          for (const m of t.matchAll(pattern)) collect(m, true)
        }
    }
    // «قابل تبدیل تا ۹۰۰میلیون با ۶م اجاره» omits the deposit label.
    const endpoint = new RegExp(
      `قابل\\s*تبدیل\\s*تا\\s*${money('d')}\\s*با\\s*${money('r')}\\s*${rentLabel}`,
      'g',
    )
    for (const m of t.matchAll(endpoint)) collect(m)
    found.sort((a, b) => a.index - b.index || b.end - a.end)
    let lastEnd = -1
    for (const f of found) {
      if (f.index < lastEnd) continue
      lastEnd = f.end
      if (offers.some((o) => o.deposit === f.pair.deposit && o.rent === f.pair.rent)) continue
      offers.push(f.pair)
      record(f.index, f.end)
    }
    if (offers.length) facts.offers = offers
  }
  if (evidenceRange) facts.evidence = excerpt(text, ...evidenceRange)
  return facts
}
