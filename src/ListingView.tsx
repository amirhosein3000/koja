import { useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  Check,
  CircleCheck,
  Copy,
  EqualApproximately,
  MessageCircleQuestion,
  TriangleAlert,
  Quote,
  Plus,
  Scale,
} from 'lucide-react'
import type { Listing, Pair } from './types'
import { Facade } from './Facade'
import { fmt, pairText, type Result } from './search'
import { equivalent } from './decisions'
import { Warnings } from './controls'

const status = {
  explicit: ['پیشنهاد دوم آگهی', Quote],
  estimate: ['نیاز به توافق', EqualApproximately],
  direct: ['داخل بودجه', CircleCheck],
  excluded: ['نیاز به بررسی', TriangleAlert],
} as const
function Badge({ row }: { row: Result }) {
  const [label, Icon] = status[row.match.kind]
  return (
    <span className={'badge ' + row.match.kind}>
      <Icon size={15} />
      {label}
    </span>
  )
}
const floor = (h: Listing) =>
  h.floor === null ? 'طبقه نامشخص' : h.floor === 0 ? 'همکف' : 'طبقه ' + fmt(h.floor)
const beds = (h: Listing) =>
  h.rooms === null ? 'اتاق نامشخص' : h.rooms ? fmt(h.rooms) + ' خواب' : 'بدون اتاق'
export const title = (h: Listing) => 'آپارتمان ' + fmt(h.area) + ' متری در ' + h.hood
function Specs({ home: h }: { home: Listing }) {
  return (
    <p className="specs">
      <span>{beds(h)}</span>
      <span>{floor(h)}</span>
      <span>ساخت {h.year.toLocaleString('fa-IR', { useGrouping: false })}</span>
    </p>
  )
}
function Money({ p }: { p: Pair }) {
  return (
    <div className="money">
      <div>
        <small>{p.rent ? 'ودیعه' : 'رهن کامل'}</small>
        <strong>{fmt(p.deposit)}</strong> میلیون
      </div>
      {p.rent > 0 && (
        <div>
          <small>اجاره</small>
          <strong>{fmt(p.rent)}</strong> میلیون
        </div>
      )}
    </div>
  )
}
type Actions = { saved: boolean; chosen: boolean; save: () => void; choose: () => void }
export function AdRow({
  row,
  open,
  highlight,
  saved,
  save,
  chosen,
  choose,
}: Actions & { row: Result; open: () => void; highlight: (s: string) => void }) {
  const { home: h, match: m } = row
  return (
    <article
      className="result"
      onMouseEnter={() => highlight(h.hood)}
      onMouseLeave={() => highlight('')}
      onFocus={() => highlight(h.hood)}
      onBlur={() => highlight('')}
    >
      <button className="open-row" onClick={open}>
        <div className="drawing">
          <Facade id={h.id} />
        </div>
        <div className="info">
          <Badge row={row} />
          <h3>{title(h)}</h3>
          <Specs home={h} />
          {m.kind === 'explicit' && <small className="was">مبلغ اصلی · {pairText(h)}</small>}
          <Money p={m.pair ?? h} />
        </div>
      </button>
      <button
        className="icon-btn save"
        aria-label={(saved ? 'حذف از نشان‌ها، ' : 'نشان کردن ') + h.hood}
        aria-pressed={saved}
        onClick={save}
      >
        <Bookmark fill={saved ? 'currentColor' : 'none'} />
      </button>
      {m.kind === 'explicit' && (
        <button className="proof" onClick={open}>
          <Quote size={17} />
          <span>«{h.evidence}»</span>
          <ArrowLeft size={17} />
        </button>
      )}
      {m.kind === 'estimate' && <p className="hint subnote">آگهی اصلی · {pairText(h)} تومان</p>}
      {m.kind === 'excluded' && <p className="hint subnote">{m.reason}</p>}
      <div className="row-bottom">
        <button className="compare-check" aria-pressed={chosen} onClick={choose}>
          {chosen ? <Check /> : <Plus />}
          {chosen ? 'در مقایسه' : 'مقایسه'}
        </button>
        <button className="link" onClick={open}>
          جزئیات و شرایط <ArrowLeft size={16} />
        </button>
      </div>
    </article>
  )
}

export function Detail({ row, saved, save, chosen, choose }: Actions & { row: Result }) {
  const { home: h, match: m } = row
  const [copy, setCopy] = useState('')
  const question =
    'سلام، آپارتمان ' +
    fmt(h.area) +
    ' متری ' +
    h.hood +
    ' هنوز موجوده؟ ' +
    (m.pair ? 'با ' + pairText(m.pair) + ' تومان امکان اجاره هست؟ ' : 'شرایط فعلی ودیعه و اجاره چیه؟ ') +
    (h.tandem ? 'پارکینگ مستقله یا مزاحم؟ ' : h.parking ? 'جای پارک مستقله؟ ' : '') +
    (h.roomConflict ? 'الان چند اتاق مجزا داره؟' : 'زمان تحویل چه موقعه؟')
  return (
    <div className="detail">
      <div className="detail-lead">
        <div className="drawing">
          <Facade id={h.id} />
        </div>
        <div>
          <Badge row={row} />
          <Specs home={h} />
          <div className="amenities">
            {['آسانسور', 'پارکینگ', 'انباری'].map((l, i) => (
              <span key={l}>
                {l} {[h.elevator, h.parking, h.storage][i] ? 'دارد' : 'ندارد'}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="deal">
        <span>مبلغ اصلی آگهی</span>
        <b>{pairText(h)} تومان</b>
      </div>
      {m.pair && m.kind !== 'direct' && (
        <div className="deal best">
          <span>{m.kind === 'explicit' ? 'پیشنهاد دوم در متن' : 'برآورد با نرخ ماهانهٔ ۳٪'}</span>
          <b>{pairText(m.pair)} تومان</b>
        </div>
      )}
      <p>{m.reason}</p>
      {m.kind === 'estimate' && (
        <p className="hint">
          هر ۱۰۰ میلیون تومان تغییر ودیعه را معادل ۳ میلیون تومان اجاره در نظر گرفتیم. این مبلغ پیشنهادی را
          پیش از بازدید تأیید کنید.
        </p>
      )}
      {h.evidence ? (
        <blockquote>
          «{h.evidence}»<small>از متن آگهی</small>
        </blockquote>
      ) : (
        <p className="hint">مبنای بررسی، فیلدهای ثبت‌شدهٔ آگهی است. متن کامل بررسی نشده است.</p>
      )}
      <Warnings facts={h} />
      {h.expected && (
        <div className="estimate-box">
          <b>مقایسه با آگهی‌های مشابه</b>
          <div className="between">
            <span>معادل ماهانهٔ {m.kind === 'explicit' ? 'پیشنهاد دوم' : 'مبلغ اصلی'}</span>
            <strong>{fmt(equivalent(m.kind === 'explicit' && m.pair ? m.pair : h))} میلیون</strong>
          </div>
          <div className="between">
            <span>برآورد مدل برای این خانه</span>
            <strong>{fmt(h.expected)} میلیون</strong>
          </div>
          <details>
            <summary>مبنای محاسبه و خطای مدل</summary>
            <p>
              برای مقایسه، ۳٪ ودیعه را به اجارهٔ ماهانه اضافه می‌کنیم. این عدد معادل مقایسه است و هر ماه پرداخت
              نمی‌شود.
            </p>
            <p>
              مدل با مشخصات ملک و مرکز محله در ۳۰٬۳۸۱ آگهی قبلی آموزش دید. در ۷٬۷۵۰ آگهی هفتهٔ بعد، میانهٔ درصد
              خطای مطلق حدود ۱۱٪ بود. برآورد مربوط به قیمت پیشنهادی همان دوره است و ارزش فعلی یا قیمت قرارداد
              را نشان نمی‌دهد.
            </p>
          </details>
        </div>
      )}
      <div className="question">
        <b>
          <MessageCircleQuestion size={18} /> پیش از بازدید بپرسید
        </b>
        <p>{question}</p>
        <button
          className="link"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(question)
              setCopy('کپی شد')
            } catch {
              setCopy('متن را انتخاب و کپی کنید')
            }
          }}
        >
          <Copy size={16} />
          {copy || 'کپی پرسش'}
        </button>
      </div>
      <p className="hint">
        تصویر، طرح نمونه است.{' '}
        <a href={'https://divar.ir/v/' + encodeURIComponent(h.id)} target="_blank" rel="noreferrer">
          آگهی اصلی در دیوار
        </a>{' '}
        در ۱۷ آبان ۱۴۰۵ در آرشیو ثبت شده و ممکن است منقضی شده باشد. شناسهٔ دیوار <bdi>{h.id}</bdi>
      </p>
      <div className="actions">
        <button className="primary" onClick={save}>
          <Bookmark fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'حذف از نشان‌ها' : 'نشان کردن'}
        </button>
        <button className="outlined" onClick={choose}>
          <Scale />
          {chosen ? 'حذف از مقایسه' : 'افزودن به مقایسه'}
        </button>
      </div>
    </div>
  )
}
export function Compare({
  rows,
  remove,
  open,
}: {
  rows: Result[]
  remove: (h: Listing) => void
  open: (h: Listing) => void
}) {
  if (!rows.length) return <p>از فهرست، تا سه آگهی را برای مقایسه انتخاب کنید.</p>
  return (
    <div className="comparison">
      {rows.map((row) => {
        const { home: h, match: m } = row
        return (
          <article key={h.id}>
            <h3>{title(h)}</h3>
            <Badge row={row} />
            <dl>
              <dt>مبلغ آگهی</dt>
              <dd>{pairText(h)}</dd>
              <dt>مبلغ متناسب با بودجه</dt>
              <dd>{m.pair ? pairText(m.pair) : 'خارج از محدوده'}</dd>
              <dt>معادل ماهانه با نرخ ۳٪</dt>
              <dd>{m.pair ? fmt(equivalent(m.pair)) + ' میلیون' : '—'}</dd>
              <dt>مشخصات</dt>
              <dd>
                {beds(h)}، {floor(h)}، ساخت {fmt(h.year)}
              </dd>
              <dt>پارکینگ / آسانسور / انباری</dt>
              <dd>{[h.parking, h.elevator, h.storage].map((v) => (v ? 'دارد' : 'ندارد')).join(' / ')}</dd>
            </dl>
            <button className="link" onClick={() => open(h)}>
              دیدن جزئیات <ArrowLeft size={16} />
            </button>
            <button className="plain" onClick={() => remove(h)}>
              حذف از مقایسه
            </button>
          </article>
        )
      })}
    </div>
  )
}
