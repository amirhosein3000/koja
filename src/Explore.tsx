import { useMemo, useState } from 'react'
import { ArrowLeft, LocateFixed, ChartNoAxesColumn } from 'lucide-react'
import type { Listing } from './types'
import { fmt, search, type Filters } from './search'
import { nearby, scenarios } from './decisions'

export function Explore({
  data,
  hoods,
  f,
  apply,
}: {
  data: Listing[]
  hoods: Listing[]
  f: Filters
  apply: (v: Filters) => void
}) {
  const [place, tab] = useState(false)
  const [a, setA] = useState('ونک')
  const [b, setB] = useState('فلسطین (میدان انقلاب)')
  const options = useMemo(() => scenarios(data, f), [data, f])
  const largest = Math.max(1, ...options.map((x) => x.known + x.estimated))
  const supply = useMemo(() => search(data, { ...f, hood: '' }).all, [data, f])
  const nearest = useMemo(
    () =>
      nearby(
        supply,
        hoods.find((x) => x.hood === a)!,
        hoods.find((x) => x.hood === b)!,
      ).slice(0, 5),
    [a, b, supply, hoods],
  )
  return (
    <section className="explore">
      <div className="switch">
        <button aria-pressed={!place} onClick={() => tab(false)}>
          <ChartNoAxesColumn size={18} />
          تغییر بودجه
        </button>
        <button aria-pressed={place} onClick={() => tab(true)}>
          <LocateFixed size={18} />
          دو مقصد
        </button>
      </div>
      {!place ? (
        <>
          <p>با همین فیلترها، کدام ترکیب ودیعه و اجاره انتخاب بیشتری می‌دهد؟</p>
          <div className="key">
            <span>مبلغ درج‌شده</span>
            <span>نیاز به توافق</span>
          </div>
          {options.map(({ filters, known, estimated }, i) => (
            <button className="scenario" key={i} onClick={() => apply(filters)}>
              <span className="between">
                <strong>
                  {fmt(filters.deposit)} پیش، {fmt(filters.rent)} اجاره {i === 0 && <em>فعلی</em>}
                </strong>
                <b>
                  {fmt(known + estimated)} آگهی <ArrowLeft size={15} />
                </b>
              </span>
              <span className="bar">
                <i style={{ width: (100 * known) / largest + '%' }} />
                <i style={{ width: (100 * estimated) / largest + '%' }} />
              </span>
              <span className="counts">
                {fmt(known)} درج‌شده و {fmt(estimated)} مشروط به توافق
              </span>
            </button>
          ))}
          <small>
            همهٔ مبلغ‌ها به میلیون تومان است. برای تغییر بودجه، یکی از ردیف‌ها را انتخاب کنید. نرخ تبدیل فرضی
            ماهانه ۳٪ است.
          </small>
        </>
      ) : (
        <>
          <p>کدام محله فاصلهٔ نفر دورتر را کمتر می‌کند؟</p>
          <div className="two">
            {[a, b].map((val, i) => (
              <label key={i}>
                {i ? 'مقصد دوم' : 'مقصد اول'}
                <select value={val} onChange={(e) => (i ? setB : setA)(e.target.value)}>
                  {hoods.map((h) => (
                    <option key={h.hood}>{h.hood}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <small>
            فاصلهٔ مستقیم بین مرکز محله‌ها به کیلومتر است. زمان و مسیر رفت‌وآمد محاسبه نمی‌شود. در کل تهران با
            بودجه و مشخصات فعلی جست‌وجو می‌کنیم.
          </small>
          {a === b ? (
            <p>دو محلهٔ متفاوت انتخاب کنید.</p>
          ) : nearest.length ? (
            nearest.map((x) => (
              <button key={x.hood} className="scenario" onClick={() => apply({ ...f, hood: x.hood })}>
                <span className="between">
                  <strong>{x.hood}</strong>
                  <b>
                    {fmt(x.known + x.estimated)} آگهی <ArrowLeft size={15} />
                  </b>
                </span>
                <span className="dist">
                  <span>
                    تا مقصد اول <b>{fmt(+x.first.toFixed(1))}</b>
                  </span>
                  <span>
                    تا مقصد دوم <b>{fmt(+x.second.toFixed(1))}</b>
                  </span>
                </span>
                <span className="counts">
                  {fmt(x.known)} درج‌شده و {fmt(x.estimated)} مشروط به توافق
                </span>
              </button>
            ))
          ) : (
            <p>با این بودجه و مشخصات در تهران آگهی پیدا نشد.</p>
          )}
        </>
      )}
    </section>
  )
}
