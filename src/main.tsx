import { useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowDownWideNarrow,
  Bookmark,
  ChevronDown,
  CircleHelp,
  ClipboardCheck,
  ChartNoAxesColumn,
  List,
  Map as MapIcon,
  MapPin,
  Scale,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import '@fontsource-variable/vazirmatn'
import CityMap from './CityMap'
import { AdRow, Compare, Detail, title } from './ListingView'
import { Dialog, EditFilters, Neighborhood, Review } from './controls'
import {
  defaults,
  fmt,
  search,
  sortResults,
  alternatives,
  type Filters,
  type Mode,
  type Order,
} from './search'
import { matchBudget } from './match'
import type { Listing } from './types'
import './app.css'
import { Explore } from './Explore'
import './release.css'

type Modal = 'hood' | 'filters' | 'review' | 'about' | 'compare' | 'detail' | 'explore' | null
const modeNames: Record<Mode, string> = {
  all: 'همه',
  stated: 'مبلغ درج‌شده',
  estimate: 'نیاز به توافق',
  excluded: 'موارد ردشده',
}
function readList(key: string, max: number): string[] {
  try {
    const v = JSON.parse(localStorage.getItem('koja-' + key) ?? '[]')
    return Array.isArray(v) ? [...new Set<string>(v.filter((x) => typeof x === 'string'))].slice(0, max) : []
  } catch {
    return []
  }
}
function App({ data }: { data: Listing[] }) {
  const [f, setFilters] = useState<Filters>(defaults)
  const [mode, setMode] = useState<Mode>('all')
  const [order, sort] = useState<Order>('best')
  const [savedOnly, showSaved] = useState(false)
  const [saved, setSaved] = useState(() => readList('saved', 500))
  const [selected, setSelected] = useState(() => readList('compare', 3))
  const [limit, more] = useState(12)
  const [hover, highlight] = useState('')
  const [mapView, toggleMap] = useState(false)
  const [modal, open] = useState<Modal>(null)
  const [home, setHome] = useState<Listing | null>(null)
  const [focus, setFocus] = useState('deposit')
  const [notice, setNotice] = useState('')
  const scroll = useRef<HTMLDivElement>(null)
  const hoods = useMemo(
    () =>
      [...new Map(data.map((h) => [h.hood, h])).values()].sort((a, b) => a.hood.localeCompare(b.hood, 'fa')),
    [data],
  )
  const index = useMemo(() => new Map(data.map((h) => [h.id, h])), [data])
  const groups = useMemo(() => search(data, f), [data, f])
  const displayRow = (home: Listing) => ({
    home,
    match: groups.excluded.find((r) => r.home.id === home.id)?.match ?? matchBudget(home, f),
  })
  const rows = useMemo(
    () =>
      savedOnly
        ? saved
            .map((id) => index.get(id))
            .filter((h): h is Listing => !!h)
            .map(displayRow)
        : sortResults(groups[mode], order),
    [savedOnly, saved, index, groups, mode, order],
  )
  const picks = selected
    .map((id) => index.get(id))
    .filter((x): x is Listing => !!x)
    .map(displayRow)
  const suggestions = useMemo(
    () => (!rows.length && !savedOnly ? alternatives(data, f, mode) : []),
    [rows.length, savedOnly, data, f, mode],
  )
  const conveniences = Number(f.parking) + Number(f.elevator) + Number(f.storage)
  const close = () => open(null)
  const apply = (val: Filters) => {
    setFilters(val)
    showSaved(false)
    setMode('all')
    close()
    highlight('')
    toggleMap(false)
  }
  const pickHood = (s: string) => apply({ ...f, hood: s })
  const filters = (k: string) => {
    setFocus(k)
    open('filters')
  }
  const details = (h: Listing) => {
    setHome(h)
    open('detail')
  }
  const updateSelection = (h: Listing, book: boolean) => {
    const ids = book ? saved : selected
    const was = ids.includes(h.id)
    if (!was && ids.length >= (book ? 500 : 3)) {
      setNotice(book ? 'فهرست نشان‌ها پر است.' : 'حداکثر ۳ خانه را می‌توانید مقایسه کنید.')
      return
    }
    const next = was ? ids.filter((id) => id !== h.id) : [h.id, ...ids]
    if (book) setSaved(next)
    else setSelected(next)
    try {
      localStorage.setItem(book ? 'koja-saved' : 'koja-compare', JSON.stringify(next))
    } catch {
      setNotice('ذخیره در مرورگر در دسترس نیست. تغییرات موقت است.')
    }
  }
  const actions = (h: Listing) => ({
    saved: saved.includes(h.id),
    chosen: selected.includes(h.id),
    save: () => updateSelection(h, true),
    choose: () => updateSelection(h, false),
  })
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(''), 3500)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    more(12)
    scroll.current?.scrollTo(0, 0)
    highlight('')
  }, [f, mode, order, savedOnly])
  const titles = {
    hood: 'جست‌وجوی خانه',
    explore: 'بودجه و محله را مقایسه کنید',
    filters: 'بودجه و فیلترها',
    review: 'بررسی متن آگهی',
    compare: 'مقایسهٔ خانه‌ها',
    detail: home ? title(home) : '',
    about: 'دربارهٔ داده‌ها',
  }
  const mapActive = savedOnly ? '' : f.hood
  return (
    <div className="app">
      <header className="top">
        <button
          className="brand"
          onClick={() => {
            apply(defaults)
            sort('best')
          }}
          aria-label="کجا، بازگشت به جست‌وجو"
        >
          <img src="./koja.svg" alt="" />
          کجا
        </button>
        <button className="city" onClick={() => open('hood')}>
          <MapPin size={19} />
          تهران
          <ChevronDown size={16} />
        </button>
        <button className="searchbox" onClick={() => open('hood')}>
          <Search size={20} />
          {f.hood || 'محله یا شرایط خانه را بنویسید'}
        </button>
        <div className="top-actions">
          <button
            title="نشان‌ها"
            className={'nav' + (savedOnly ? ' active' : '')}
            onClick={() => {
              showSaved(!savedOnly)
              toggleMap(false)
            }}
            aria-label="نشان‌ها"
            aria-pressed={savedOnly}
          >
            <Bookmark />
            <span>نشان‌ها</span>
            {saved.length > 0 && <b>{fmt(saved.length)}</b>}
          </button>
          <button title="مقایسه" className="nav" onClick={() => open('compare')} aria-label="مقایسه">
            <Scale />
            <span>مقایسه</span>
            {picks.length > 0 && <b>{fmt(picks.length)}</b>}
          </button>
          <button className="primary paste" onClick={() => open('review')}>
            <ClipboardCheck />
            بررسی <span>متن </span>آگهی
          </button>
        </div>
      </header>
      <div className="toolbar">
        <button className="mobile-search outlined" onClick={() => open('hood')}>
          <Search size={17} />
          {f.hood || 'محله'}
        </button>
        {f.hood && (
          <button className="filter active" onClick={() => pickHood('')}>
            {f.hood}
            <X size={14} />
          </button>
        )}
        <button className="filter budget" onClick={() => filters('deposit')}>
          ودیعه تا {fmt(f.deposit)} میلیون
          <ChevronDown />
        </button>
        <button className="filter budget" onClick={() => filters('rent')}>
          {f.rent ? 'اجاره تا ' + fmt(f.rent) + ' میلیون' : 'رهن کامل'}
          <ChevronDown />
        </button>
        <button className={'filter optional' + (f.beds ? ' active' : '')} onClick={() => filters('beds')}>
          {f.beds ? fmt(f.beds) + ' خواب' + (f.beds === 3 ? ' به بالا' : '') : 'تعداد اتاق'}
          <ChevronDown />
        </button>
        <button
          className={'filter optional' + (f.min || f.max ? ' active' : '')}
          onClick={() => filters('min')}
        >
          {f.min || f.max
            ? [f.min ? 'از ' + fmt(f.min) : '', f.max ? 'تا ' + fmt(f.max) : ''].join(' ') + ' متر'
            : 'متراژ'}
          <ChevronDown />
        </button>
        <button className="filter more" onClick={() => filters('more')}>
          <SlidersHorizontal />
          فیلترها{conveniences > 0 && ' (' + fmt(conveniences) + ')'}
        </button>
        <button className="filter explore-btn" onClick={() => open('explore')}>
          <ChartNoAxesColumn />
          بودجه و دو مقصد
        </button>
        <button className="about" onClick={() => open('about')}>
          <CircleHelp size={17} />
          آرشیو ۱۷ آبان ۱۴۰۵
        </button>
      </div>
      <main>
        <div className={'list-panel' + (mapView ? ' mobile-hidden' : '')} ref={scroll}>
          <section className="results-head">
            <div className="between">
              <h1>{savedOnly ? 'خانه‌های نشان‌شده' : 'اجاره آپارتمان در ' + (f.hood || 'تهران')}</h1>
              {savedOnly ? (
                <button className="link" onClick={() => showSaved(false)}>
                  همهٔ آگهی‌ها
                </button>
              ) : (
                <label
                  className="sort"
                  data-current={
                    {
                      best: 'پیشنهادی',
                      rent: 'کمترین اجاره',
                      deposit: 'کمترین ودیعه',
                      area: 'بیشترین متراژ',
                    }[order]
                  }
                >
                  <ArrowDownWideNarrow size={19} />
                  <select
                    aria-label="مرتب‌سازی"
                    value={order}
                    onChange={(e) => sort(e.target.value as Order)}
                  >
                    <option value="best">پیشنهادی</option>
                    <option value="rent">کمترین اجاره</option>
                    <option value="deposit">کمترین ودیعه</option>
                    <option value="area">بیشترین متراژ</option>
                  </select>
                  <ChevronDown size={14} />
                </label>
              )}
            </div>
            <div className="metadata" aria-live="polite">
              {fmt(rows.length)} آگهی <i /> مبلغ‌ها به تومان <i /> تصویرها نمادین‌اند
            </div>
            <button className="archive-mobile" onClick={() => open('about')}>
              <CircleHelp size={15} />
              آرشیو ۱۷ آبان ۱۴۰۵
            </button>
            {!savedOnly && (
              <div className="tabs">
                {(Object.keys(modeNames) as Mode[]).map((k) => (
                  <button key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>
                    {modeNames[k]} <span>{fmt(groups[k].length)}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
          {mode === 'excluded' && !savedOnly && (
            <p className="guide">این موارد نمونه‌هایی با شواهد متنی هستند که با شرایط شما سازگار نیستند.</p>
          )}
          {mode === 'estimate' && !savedOnly && (
            <p className="guide">مبلغ‌ها با نرخ فرضی ماهانهٔ ۳٪ محاسبه شده‌اند و نیاز به تأیید مالک دارند.</p>
          )}
          {savedOnly && (
            <p className="guide">
              همهٔ نشان‌ها را با بودجهٔ فعلی می‌بینید. فیلترهای جست‌وجو نشان‌ها را پنهان نمی‌کنند.
            </p>
          )}
          <div className="results">
            {rows.slice(0, limit).map((r) => (
              <AdRow
                key={r.home.id}
                row={r}
                open={() => details(r.home)}
                highlight={highlight}
                {...actions(r.home)}
              />
            ))}
            {rows.length > limit && (
              <button className="outlined load" onClick={() => more(limit + 12)}>
                نمایش آگهی‌های بیشتر <ChevronDown size={18} />
              </button>
            )}
          </div>
          {!rows.length && (
            <div className="empty">
              {savedOnly ? <Bookmark /> : <Search />}
              <h2>{savedOnly ? 'هنوز خانه‌ای نشان نکرده‌اید' : 'نتیجه‌ای با این شرایط پیدا نشد'}</h2>
              {suggestions.map(({ label, count, change }) => (
                <button
                  key={label}
                  className="outlined"
                  onClick={() => {
                    apply({ ...f, ...change })
                    setMode(mode)
                  }}
                >
                  {label} · {fmt(count)} آگهی
                </button>
              ))}
              <button
                className="primary"
                onClick={() =>
                  savedOnly ? showSaved(false) : mode !== 'all' ? setMode('all') : filters('deposit')
                }
              >
                {savedOnly ? 'مشاهدهٔ آگهی‌ها' : mode !== 'all' ? 'همهٔ نتایج' : 'ویرایش بودجه و فیلترها'}
              </button>
              {!savedOnly && (
                <button className="link" onClick={() => apply(defaults)}>
                  بازنشانی جست‌وجو
                </button>
              )}
            </div>
          )}
          <button className="source" onClick={() => open('about')}>
            داده‌های آرشیوی دیوار · ۱۷ آبان ۱۴۰۵ · دربارهٔ منابع
          </button>
        </div>
        <CityMap
          visible={mapView}
          rows={rows}
          hoods={hoods}
          active={mapActive}
          hover={hover}
          onPick={pickHood}
        />
        <button className="mobile-map" onClick={() => toggleMap(!mapView)}>
          {mapView ? <List /> : <MapIcon />}
          {mapView ? 'فهرست' : 'نقشه'}
        </button>
      </main>
      {notice && !modal && (
        <div className="toast" role="status">
          {notice}
        </div>
      )}
      {modal && (
        <Dialog key={modal} title={titles[modal]} close={close} wide={modal === 'compare'}>
          {modal === 'hood' && (
            <Neighborhood hoods={hoods} active={f.hood} select={pickHood} current={f} apply={apply} />
          )}
          {modal === 'explore' && <Explore data={data} hoods={hoods} f={f} apply={apply} />}
          {modal === 'filters' && <EditFilters initial={f} apply={apply} focus={focus} />}
          {modal === 'review' && <Review budget={f} />}
          {modal === 'detail' && home && <Detail row={displayRow(home)} {...actions(home)} />}
          {modal === 'compare' && (
            <Compare rows={picks} remove={(h) => updateSelection(h, false)} open={details} />
          )}
          {modal === 'about' && (
            <div className="about-text">
              <p>
                کجا از {fmt(data.length)} آگهی اجارهٔ تهران در آرشیو ۱۷ آبان ۱۴۰۵ (۸ نوامبر ۲۰۲۶) استفاده
                می‌کند. موجودی و قیمت امروز تأیید نشده است.
              </p>
              <p>
                نقشه مرکز تقریبی محله را نشان می‌دهد. تصویر ساختمان‌ها نقاشی نمادین است. کنار بعضی آگهی‌ها
                بخشی از متن را می‌بینید. بقیه فقط بر اساس مشخصات ثبت‌شده بررسی شده‌اند.
              </p>
              <p>
                در ترتیب پیشنهادی ابتدا مبلغ‌های جایگزینِ داخل متن، سپس مبلغ اصلی و بعد برآوردها نمایش داده
                می‌شوند. برآورد بر پایهٔ تبدیل ماهانهٔ ۳٪ است و با توافق مالک اعتبار دارد.
              </p>
              <a
                href="https://huggingface.co/datasets/Phazel/tehran-rent-asks"
                target="_blank"
                rel="noreferrer"
                dir="ltr"
              >
                Tehran rent asks, rent.nlogn.ir, from Divar listings
              </a>
              <p>
                داده‌های منتخب و دسته‌بندی‌شده با مجوز{' '}
                <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
                  CC BY-SA 4.0
                </a>
              </p>
            </div>
          )}
          {notice && <p role="status">{notice}</p>}
        </Dialog>
      )}
    </div>
  )
}

function Load() {
  const [data, set] = useState<Listing[]>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    const read = async (name: string) => {
      const r = await fetch('./data/' + name + '.json')
      if (!r.ok) throw Error()
      return r.json()
    }
    Promise.all([read('listings'), read('market').catch(() => null)])
      .then(([rows, market]) => {
        if (!Array.isArray(rows) || !rows.length) throw Error()
        for (const row of rows) {
          const value = market?.values?.[row.id]
          if (Number.isFinite(value) && value > 0) row.expected = value
        }
        set(rows)
      })
      .catch(() => fail(true))
  }, [])
  if (data) return <App data={data} />
  return (
    <div className="loading" role="status">
      <img alt="" src="./koja.svg" />
      {failed ? (
        <>
          <p>آرشیو بارگیری نشد.</p>
          <button className="primary" onClick={() => location.reload()}>
            تلاش دوباره
          </button>
        </>
      ) : (
        'در حال آماده‌سازی آگهی‌ها…'
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<Load />)
