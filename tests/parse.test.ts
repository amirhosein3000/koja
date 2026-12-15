import test from 'node:test'
import assert from 'node:assert/strict'
import { parseListing } from '../src/parse.ts'

test('extracts published and explicitly stated alternative pairs', () => {
  const text = '۲۵۰ میلیون پیش و ۲۵ میلیون اجاره، قابل تبدیل به ۴۰۰ میلیون پیش و ۲۰ میلیون اجاره'
  const result = parseListing(text)
  assert.deepEqual(result.offers, [
    { deposit: 250, rent: 25 },
    { deposit: 400, rent: 20 },
  ])
  assert.ok(result.evidence && text.includes(result.evidence))
})

test('supports Arabic and Latin digits, reversed labels, and decimal amounts', () => {
  assert.deepEqual(parseListing('اجاره ١٣٫٥ میلیون و رهن ٧٠٠ میلیون').offers, [{ deposit: 700, rent: 13.5 }])
  assert.deepEqual(parseListing('1150 میلیون پیش، 0 اجاره').offers, [{ deposit: 1150, rent: 0 }])
  assert.deepEqual(parseListing('پیش 250 و اجاره 25 میلیون').offers, [{ deposit: 250, rent: 25 }])
  assert.deepEqual(parseListing('رهن ۲۵۰٬۰۰۰٬۰۰۰ تومان و اجاره ۲۵۰٬۰۰۰٬۰۰۰ ریال').offers, [
    { deposit: 250, rent: 25 },
  ])
})

test('supports explicit deposit bounds and ranges', () => {
  assert.equal(parseListing('حداقل ۹۰۰ میلیون پیش').minDeposit, 900)
  assert.equal(parseListing('سقف ودیعه ۱۴۰۰ میلیون').maxDeposit, 1400)
  assert.equal(parseListing('پیش حداقل ۹۰۰ میلیون').minDeposit, 900)
  const range = parseListing('ودیعه از ۹۰۰ تا ۱۱۰۰ میلیون')
  assert.equal(range.minDeposit, 900)
  assert.equal(range.maxDeposit, 1100)
  assert.equal(parseListing('حداقل ۹۰۰ میلیون پیش و ۶ میلیون اجاره').offers, undefined)
  assert.equal(parseListing('حداقل ۹۰۰ میلیون پیش نیست').minDeposit, undefined)
})

test('negated conversion cannot become an offer', () => {
  for (const phrase of [
    'غیرقابل تبدیل',
    'قابل تبدیل نمی‌باشد',
    'تبدیل ندارد',
    'قابل تبدیل نیست',
    'قابل تبدیل به ۴۰۰ میلیون پیش و ۲۰ میلیون اجاره نیست',
  ]) {
    const result = parseListing(`${phrase}، ۲۵۰ میلیون پیش و ۲۵ میلیون اجاره`)
    assert.equal(result.blocked, true, phrase)
    assert.equal(result.offers, undefined, phrase)
  }
})

test('detects current room conflicts and tandem parking with negation checks', () => {
  const result = parseListing('یک‌خوابه است و امکان دوخوابه شدن دارد، پارکینگ مزاحم')
  assert.equal(result.roomConflict, true)
  assert.equal(result.tandem, true)
  assert.equal(parseListing('دو خواب نیست').roomConflict, true)
  assert.equal(parseListing('پارکینگ مستقل نیست').tandem, true)
  assert.equal(parseListing('پارکینگ مزاحم نیست').tandem, undefined)
  assert.equal(parseListing('پارکینگ غیرمزاحم و دوخوابه').tandem, undefined)
  assert.equal(parseListing('دوخوابه با امکان سه خوابه شدن').roomConflict, undefined)
})

test('leaves absent, malformed, hypothetical and unscaled amounts unknown', () => {
  for (const text of [
    '',
    'آپارتمان روشن و خوش نقشه',
    'پیش ۲۵۰ و اجاره ۲۵',
    'پیش ۲۵۰,۰۰ و اجاره ۲۵ میلیون',
    'اگر ۴۰۰ میلیون پیش و ۲۰ میلیون اجاره باشد',
    '۴۰۰ میلیون پیش و ۲۰ میلیون اجاره نیست',
    '-۲۵۰ میلیون پیش و ۲۵ میلیون اجاره',
    'پیش ۲۵۰ تومان و اجاره ۲۵ تومان',
  ]) {
    assert.equal(parseListing(text).offers, undefined, text)
  }
})

test('deduplicates repeated pairs and preserves the original evidence', () => {
  const text = 'پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون؛ پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون'
  const result = parseListing(text)
  assert.deepEqual(result.offers, [{ deposit: 250, rent: 25 }])
  assert.ok(result.evidence && text.includes(result.evidence))
})

test('reads confirmed conversion shorthand and compound amounts', () => {
  for (const [text, expected] of [
    ['قابل تبدیل تا ۴۰۰پیش و ۲۰ اجاره', { deposit: 400, rent: 20 }],
    ['قابل تبدیل تا ۷۰۰ میلیون تومان رهن + ۱۳ میلیون و ۵۰۰ هزار تومان اجاره', { deposit: 700, rent: 13.5 }],
    ['قابل تبدیل تا ۹۰۰میلیون با ۶م اجاره', { deposit: 900, rent: 6 }],
  ] as const) {
    const result = parseListing(text)
    assert.deepEqual(result.offers, [expected])
    assert.ok(result.evidence && text.includes(result.evidence))
  }
})

test('converts explicit rial scales and rejects questions and negative offers', () => {
  assert.deepEqual(parseListing('پیش ۵۰۰ میلیون ریال و اجاره ۲۰ میلیون تومان').offers, [
    { deposit: 50, rent: 20 },
  ])
  assert.equal(parseListing('پیش ۵۰۰ میلیون ریال و اجاره ۲۰').offers, undefined)
  for (const text of [
    'پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون؟',
    'آیا پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون',
    'قابل تبدیل تا ۴۰۰پیش و ۲۰ اجاره نیست',
    'پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون رو قبول نداریم',
    'پیش ۲۵۰ میلیون و اجاره ۲۵ میلیون امکان پذیر نیست',
  ]) {
    assert.equal(parseListing(text).offers, undefined, text)
  }
})
