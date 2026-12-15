import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, ChevronLeft, MapPin, Search, X, ClipboardCheck } from 'lucide-react'
import { clean, defaults, fmt, pairText, type Filters } from './search'
import { parseListing } from './parse'
import type { Facts, Listing, Pair } from './types'
import { intent } from './decisions'

export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = box.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={box}
      aria-labelledby="modal-heading"
      onCancel={close}
      className={wide ? 'wide' : ''}
      onClick={(e) => {
        if (e.target === box.current) close()
      }}
    >
      <div className="dialog-body">
        <header>
          <h2 id="modal-heading">{title}</h2>
          <button className="icon-btn" onClick={close} aria-label="بستن">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function Neighborhood({
  hoods,
  select,
  active,
  current,
  apply,
}: {
  hoods: Listing[]
  select: (s: string) => void
  active: string
  current: Filters
  apply: (f: Filters) => void
}) {
  const [value, setValue] = useState('')
  const options = hoods.filter((h) => clean(h.hood).includes(clean(value))).map((r) => r.hood)
  const list = value ? options : ['', ...options]
  const parsed = intent(value, hoods)
  const draft = { ...current, ...parsed }
  const hasIntent = Object.keys(parsed).some((k) => k !== 'hood')
  return (
    <>
      <label className="qfield">
        <Search />
        <input
          autoFocus
          aria-label="نام محله"
          placeholder="اسم محله یا شرایط خانه"
          maxLength={300}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !hasIntent && list.length) select(list[0])
          }}
        />
      </label>
      {!value && (
        <button
          className="sample-intent"
          onClick={() =>
            setValue('دو خواب، ۶۰ تا ۹۰ متر، ۸۰۰ میلیون پیش و ۲۰ میلیون اجاره با آسانسور و پارکینگ')
          }
        >
          مثال · دو خواب، ۶۰ تا ۹۰ متر، ۸۰۰ میلیون پیش و ۲۰ میلیون اجاره با آسانسور و پارکینگ
        </button>
      )}
      {hasIntent ? (
        <div className="intent-preview">
          <strong>فیلترهای پیشنهادی</strong>
          <p>
            {draft.hood || 'همهٔ محله‌های تهران'} · {pairText(draft)} تومان
          </p>
          <p>
            {[
              draft.beds ? fmt(draft.beds) + ' خواب' + (draft.beds === 3 ? ' به بالا' : '') : '',
              draft.min ? 'از ' + fmt(draft.min) + ' متر' : '',
              draft.max ? 'تا ' + fmt(draft.max) + ' متر' : '',
              draft.parking ? 'پارکینگ مستقل' : '',
              draft.elevator ? 'آسانسور' : '',
              draft.storage ? 'انباری' : '',
            ]
              .filter(Boolean)
              .join('، ')}
          </p>
          <small>
            فقط موارد بالا اعمال می‌شوند. برای مواردی که تشخیص داده نشد، فیلترهای قبلی حفظ شده‌اند.
          </small>
          <button className="primary" onClick={() => apply(draft)}>
            اعمال و جست‌وجو
          </button>
        </div>
      ) : (
        <div className="choices">
          {list.map((s) => (
            <button key={s} onClick={() => select(s)}>
              <MapPin size={18} />
              {s || 'همهٔ محله‌های تهران'}
              {s === active ? <Check /> : <ChevronLeft />}
            </button>
          ))}
          {!list.length && <p>محله‌ای با این نام پیدا نشد. بخشی از نام را امتحان کنید.</p>}
        </div>
      )}
    </>
  )
}

export function EditFilters({
  initial,
  apply,
  focus,
}: {
  initial: Filters
  apply: (f: Filters) => void
  focus: string
}) {
  const [form, set] = useState(initial)
  const [inputs, change] = useState({
    deposit: fmt(initial.deposit),
    rent: fmt(initial.rent),
    min: initial.min ? fmt(initial.min) : '',
    max: initial.max ? fmt(initial.max) : '',
  })
  const [err, error] = useState('')
  const field = (k: keyof typeof inputs, label: string, unit: string) => (
    <label className="number">
      {label}
      <span>
        <input
          aria-label={label}
          autoFocus={focus === k}
          inputMode="decimal"
          value={inputs[k]}
          placeholder="بدون محدودیت"
          maxLength={12}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            change({ ...inputs, [k]: e.target.value })
            error('')
          }}
        />
        {unit}
      </span>
    </label>
  )
  return (
    <form
      className="filters-form"
      onSubmit={(e) => {
        e.preventDefault()
        const { deposit, rent, min, max } = inputs
        const invalid = (v: string) => !/^\d+(?:\.\d{1,3})?$/.test(clean(v))
        if ([deposit, rent].some(invalid)) return error('هر دو سقف را با عدد صفر یا بیشتر وارد کنید.')
        if ([min, max].some((v) => v && (!/^\d+$/.test(clean(v)) || Number(clean(v)) < 1)))
          return error('متراژ باید یک عدد صحیح بزرگ‌تر از صفر باشد.')
        const low = Number(clean(min)),
          high = Number(clean(max))
        if (high && low > high) return error('کمترین متراژ باید از بیشترین متراژ کوچک‌تر باشد.')
        apply({ ...form, deposit: Number(clean(deposit)), rent: Number(clean(rent)), min: low, max: high })
      }}
    >
      <div className="two">
        {field('deposit', 'حداکثر ودیعه', 'میلیون')}
        {field('rent', 'حداکثر اجاره', 'میلیون')}
      </div>
      <p className="hint">مبلغ‌ها به میلیون تومان است. برای رهن کامل، اجاره را صفر بگذارید.</p>
      <div className="two">
        {field('min', 'کمترین متراژ', 'متر')}
        {field('max', 'بیشترین متراژ', 'متر')}
      </div>
      <fieldset>
        <legend>تعداد اتاق</legend>
        <div className="room-buttons">
          {['همه', '۱ خواب', '۲ خواب', '۳ خواب و بیشتر'].map((s, i) => (
            <button
              key={i}
              type="button"
              className="outlined"
              aria-pressed={form.beds === i}
              onClick={() => set({ ...form, beds: i })}
            >
              {s}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>امکانات ضروری</legend>
        <div className="checks">
          {(
            [
              ['parking', 'پارکینگ مستقل'],
              ['elevator', 'آسانسور'],
              ['storage', 'انباری'],
            ] as const
          ).map(([k, label]) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={form[k]}
                onChange={(e) => set({ ...form, [k]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <p className="hint">
        پارکینگ‌های مزاحمِ شناسایی‌شده حذف می‌شوند. مستقل بودن جای پارک را پیش از بازدید بپرسید.
      </p>
      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary">
          نمایش نتیجه‌ها
        </button>
        <button
          type="button"
          className="plain"
          onClick={() => {
            set({ ...defaults, hood: form.hood })
            change({ deposit: '۸۰۰', rent: '۲۰', min: '', max: '' })
            error('')
          }}
        >
          بازنشانی
        </button>
      </div>
    </form>
  )
}

export function Warnings({ facts: h }: { facts: Facts }) {
  const lines = [
    h.blocked && 'تبدیل ودیعه و اجاره در متن رد شده است.',
    h.minDeposit !== undefined && 'حداقل ودیعهٔ ذکرشده ' + fmt(h.minDeposit) + ' میلیون تومان است.',
    h.maxDeposit !== undefined && 'حداکثر ودیعهٔ ذکرشده ' + fmt(h.maxDeposit) + ' میلیون تومان است.',
    h.roomConflict && 'تعداد اتاق را بررسی کنید. امکان تغییر تعداد اتاق با وضعیت فعلی فرق دارد.',
    h.tandem && 'پارکینگ مزاحم یا مشترک است.',
  ].filter(Boolean)
  return lines.length ? (
    <div className="warning">
      {lines.map((l, i) => (
        <p key={i}>{l}</p>
      ))}
    </div>
  ) : null
}
const example =
  'آپارتمان ۵۸ متری، یک خواب، آسانسور دارد. ۲۵۰ میلیون پیش و ۲۵ میلیون اجاره، قابل تبدیل به ۴۰۰ میلیون پیش و ۲۰ میلیون اجاره.'
export function Review({ budget }: { budget: Pair }) {
  const [text, change] = useState('')
  const [facts, set] = useState<Facts | null>(null)
  const edit = (s: string) => {
    change(s)
    set(null)
  }
  return (
    <div className="review">
      <p>متن آگهی را وارد کنید تا مبلغ‌ها و شرط‌های قابل تشخیص را با بودجه‌تان بسنجید.</p>
      <textarea
        autoFocus
        maxLength={4000}
        aria-label="متن آگهی"
        placeholder="مثلاً ۴۰۰ میلیون پیش و ۲۰ میلیون اجاره…"
        value={text}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="between">
        <button className="link" onClick={() => edit(example)}>
          استفاده از نمونه
        </button>
        <span className="hint">فقط در همین صفحه پردازش می‌شود.</span>
      </div>
      <button className="primary" disabled={!text.trim()} onClick={() => set(parseListing(text))}>
        <ClipboardCheck />
        بررسی با بودجهٔ من
      </button>
      {facts && (
        <div className="review-output" aria-live="polite">
          <b>سقف بودجهٔ شما</b>
          <p>{pairText(budget)}</p>
          {facts.offers?.map((p) => {
            const fits =
              p.deposit <= budget.deposit &&
              p.rent <= budget.rent &&
              (facts.minDeposit ?? 0) <= p.deposit &&
              p.deposit <= (facts.maxDeposit ?? Infinity)
            return (
              <p className={'review-pair ' + (fits ? 'fits' : '')} key={pairText(p)}>
                {pairText(p)}
                <strong>{fits ? 'داخل بودجه' : 'خارج از محدوده'}</strong>
              </p>
            )
          })}
          <Warnings facts={facts} />
          {!facts.offers?.length && (
            <p>مبلغ ودیعه و اجاره با اطمینان تشخیص داده نشد. هر دو مبلغ را با واحد «میلیون» وارد کنید.</p>
          )}
          {facts.evidence && <blockquote>{facts.evidence}</blockquote>}
          <p className="hint">بررسی خودکار محدود به الگوهای متنی است. نتیجه را با متن اصلی تطبیق دهید.</p>
        </div>
      )}
    </div>
  )
}
