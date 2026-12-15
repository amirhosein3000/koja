import { useEffect, useMemo, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocateFixed, Minus, Plus, MapPin } from 'lucide-react'
import type { Listing } from './types'
import { fmt, type Result } from './search'

const origin: L.LatLngTuple = [35.707, 51.405]
const landmarks = [
  'تجریش',
  'ونک',
  'آزادی',
  'تهرانپارس غربی',
  'صادقیه',
  'نارمک',
  'انقلاب',
  'امیرآباد',
  'جنت آباد مرکزی',
  'پونک',
  'سعادت‌آباد',
  'شهرری',
  'جواد‌‌یه',
  'میدان ولیعصر',
  'پاسداران',
  'مهرآباد',
  'پیروزی',
  'بازار',
  'یوسف آباد',
  'گیشا (کوی نصر)',
  'تهرانسر مرکزی',
  'جمهوری',
  'منیریه',
  'فاطمی',
  'امیریه',
  'دروازه شمیران',
  'عباس‌آباد',
  'شهرک غرب',
  'جیحون',
  'حشمتیه',
  'ستارخان',
  'آذربایجان',
  'طرشت',
  'میدان حر',
  'سلسبیل شمالی',
  'مجیدیه',
  'خانی‌آباد',
  'ارامنه',
]
type Props = {
  rows: Result[]
  hoods: Listing[]
  active: string
  hover: string
  onPick: (hood: string) => void
  visible: boolean
}
type Spot = { x: number; y: number; name: string; count: number }

export default function CityMap({ rows, hoods, active, hover, onPick, visible }: Props) {
  const node = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const [epoch, update] = useState(0)
  const [broken, setBroken] = useState(false)
  const [panning, setPanning] = useState(false)
  const [zoom, setZoom] = useState(12)
  const [touched, setTouched] = useState(false)
  const counts = useMemo(() => {
    const m = new Map<string, number>()
    for (const { home } of rows) m.set(home.hood, (m.get(home.hood) ?? 0) + 1)
    return m
  }, [rows])
  useEffect(() => {
    const m = L.map(node.current!, {
      zoomControl: false,
      attributionControl: false,
      minZoom: 11,
      maxZoom: 15,
      zoomSnap: 0.25,
      zoomDelta: 0.75,
      zoomAnimation: false,
      fadeAnimation: false,
      maxBoundsViscosity: 1,
      maxBounds: [
        [35.505, 51.005],
        [35.96, 51.68],
      ],
    }).setView(origin, 12.25)
    mapRef.current = m
    for (const z of [11, 12])
      for (let x = z === 12 ? 2630 : 1314; x <= (z === 12 ? 2635 : 1317); x++)
        for (let y = z === 12 ? 1610 : 805; y <= (z === 12 ? 1613 : 807); y++) {
          if (z === 11 && x >= 1315 && y <= 806) continue
          const sw = m.unproject([256 * x, 256 * (y + 1)], z),
            ne = m.unproject([256 * (x + 1), 256 * y], z)
          L.imageOverlay('./map/' + x + '-' + y + '.svg', L.latLngBounds(sw, ne), { interactive: false })
            .on('error', () => setBroken(true))
            .addTo(m)
        }
    const refresh = () => {
      setZoom(m.getZoom())
      update((v) => v + 1)
    }
    m.on('move zoom resize', refresh)
    m.on('dragstart', () => setPanning(true)).on('dragend', () => setPanning(false))
    m.on('dragstart zoomstart', () => setTouched(true))
    const ro = new ResizeObserver(() => m.invalidateSize({ animate: false }))
    ro.observe(node.current!)
    refresh()
    return () => {
      ro.disconnect()
      m.remove()
      mapRef.current = null
    }
  }, [])
  useEffect(() => {
    const m = mapRef.current
    if (!m) return
    m.invalidateSize()
    const loc = hoods.find((h) => h.hood === active)
    if (loc) m.setView([loc.lat, loc.lon], 13.5, { animate: false })
    else if (!active) {
      m.setView(origin, 12.25, { animate: false })
      setTouched(false)
    }
  }, [active, hoods, visible])
  const spots = useMemo(() => {
    const m = mapRef.current
    if (!m) return []
    const { x: w, y: h } = m.getSize()
    const pins: Spot[] = [],
      labels: Spot[] = []
    const focus = hover || active || rows[0]?.home.hood
    const sorted = hoods
      .map((r) => {
        const p = m.latLngToContainerPoint([r.lat, r.lon])
        return { x: p.x, y: p.y, name: r.hood, count: counts.get(r.hood) ?? 0 }
      })
      .filter((p) => p.x > 40 && p.x < w - 40 && p.y > 42 && p.y < h - 55)
    sorted.sort((a, b) => Number(b.name === focus) - Number(a.name === focus) || b.count - a.count)
    for (const p of sorted) {
      if (!p.count || (p.x < 72 && p.y < 180)) continue
      if (
        pins.some(
          (t) => Math.abs(p.x - t.x) < (w < 470 ? 96 : 127) && Math.abs(p.y - t.y) < (w < 470 ? 80 : 101),
        )
      )
        continue
      pins.push(p)
    }
    sorted.sort(
      (a, b) =>
        (landmarks.indexOf(a.name) < 0 ? 999 : landmarks.indexOf(a.name)) -
        (landmarks.indexOf(b.name) < 0 ? 999 : landmarks.indexOf(b.name)),
    )
    for (const p of sorted) {
      if (p.name.length > 17 || (p.x < 72 && p.y < 180)) continue
      if (
        pins.some((t) => Math.abs(p.x - t.x) < 85 && Math.abs(p.y - t.y) < 53) ||
        labels.some((t) => Math.abs(p.x - t.x) < 96 && Math.abs(p.y - t.y) < 58)
      )
        continue
      labels.push({ ...p, count: 0 })
    }
    return [...pins, ...labels]
  }, [epoch, counts, active, hover, rows, hoods])
  const reset = () => {
    if (active) onPick('')
    mapRef.current?.setView(origin, 12.25, { animate: false })
    setTouched(false)
  }
  return (
    <section className={'map-panel' + (visible ? ' show-map' : '')} aria-label="نقشهٔ محله‌های تهران">
      <div className="map" ref={node} role="region" aria-label="نقشهٔ تهران" />
      <div className={'pins' + (panning ? ' moving' : '')}>
        {spots.map((p) =>
          p.count ? (
            <button
              key={p.name}
              style={{ left: p.x, top: p.y }}
              onClick={() => onPick(active === p.name ? '' : p.name)}
              className={'pin' + (p.name === (hover || active || rows[0]?.home.hood) ? ' current' : '')}
              aria-label={p.name + '، ' + fmt(p.count) + ' آگهی'}
            >
              <span>{fmt(p.count)} خانه</span>
              <b>{p.name}</b>
            </button>
          ) : (
            <span key={p.name} className="area-label" style={{ left: p.x, top: p.y }}>
              {p.name}
            </span>
          ),
        )}
      </div>
      <div className="map-tools">
        <div>
          <button aria-label="بزرگ‌نمایی" disabled={zoom >= 15} onClick={() => mapRef.current?.zoomIn()}>
            <Plus />
          </button>
          <button aria-label="کوچک‌نمایی" disabled={zoom <= 11} onClick={() => mapRef.current?.zoomOut()}>
            <Minus />
          </button>
        </div>
        <button
          title="بازگشت به نمای تهران"
          aria-label="بازگشت به نمای تهران"
          onClick={reset}
          disabled={!touched && !active}
        >
          <LocateFixed />
        </button>
      </div>
      <div className="map-note">
        <MapPin size={16} />
        {broken ? 'بخشی از نقشه بارگیری نشد' : 'تعداد آگهی در هر محله'}
      </div>
      <div className="credit" dir="ltr">
        <a href="https://openfreemap.org/" target="_blank" rel="noreferrer">
          OpenFreeMap
        </a>{' '}
        ·{' '}
        <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">
          OpenMapTiles
        </a>{' '}
        ·{' '}
        <a href="https://openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap
        </a>
      </div>
    </section>
  )
}
