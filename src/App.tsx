import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, ChevronDown, ChevronUp, ExternalLink, LocateFixed, Minus, Plus, Search, X } from 'lucide-react'
import { currentReport, metersBetween, SIZES, statusOf, VENUE_TYPES, YES_NO, type Point, type Spot, type SpotStatus, type VenueType } from '../shared/spots.ts'
import { api, ApiError } from './api.ts'
import { Disclaimer } from './fields.tsx'
import { ago, distance, feeText, statusLine, summary } from './format.ts'
import { AddForm, EditForm, ProblemForm, ReportForm } from './forms.tsx'
import { MapView, type MapHandle } from './MapView.tsx'

type View =
  | { kind: 'list' }
  | { kind: 'spot' | 'report' | 'edit' | 'problem'; id: string }
  | { kind: 'place' }
  | { kind: 'add'; point: Point }
const DENVER: Point = { lat: 39.7392, lng: -104.9903 }
const REFRESH_MS = 60_000
const viewFromUrl = (): View => {
  const id = location.hash.match(/^#\/spot\/([\w-]+)$/)?.[1]
  return id ? { kind: 'spot', id } : { kind: 'list' }
}
const StatusIcon = ({ status }: { status: SpotStatus }) => (
  <span className="badge" data-status={status} aria-hidden="true">{status === 'open' ? <Check /> : status === 'closed' ? <X /> : <Minus />}</span>
)

export function App() {
  const [spots, setSpots] = useState<Spot[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [view, setView] = useState<View>(viewFromUrl)
  const [now, setNow] = useState(Date.now)
  const [me, setMe] = useState<Point | null>(null)
  const [center, setCenter] = useState<Point>(DENVER)
  const [mapReady, setMapReady] = useState(false)
  const [tall, setTall] = useState(false)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const [filters, setFilters] = useState({ text: '', open: false, free: false, accessible: false, type: '' as VenueType | '' })
  const [sort, setSort] = useState<'near' | 'recent'>('near')
  const map = useRef<MapHandle>(null)
  const panel = useRef<HTMLElement>(null)

  const load = useCallback(async () => {
    try {
      setSpots(await api.list())
      setLoadError('')
    } catch (e) {
      setLoadError(e instanceof ApiError ? e.message : 'Something went wrong.')
    }
  }, [])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') { setNow(Date.now()); load() } }
    load()
    const poll = setInterval(refresh, REFRESH_MS)
    const tick = setInterval(() => setNow(Date.now()), 15_000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(poll); clearInterval(tick); document.removeEventListener('visibilitychange', refresh) }
  }, [load])
  useEffect(() => {
    const onHash = () => setView(viewFromUrl())
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), toast.undo ? 10_000 : 5000)
    return () => clearTimeout(t)
  }, [toast])

  // Each new screen starts at the top, with its heading focused for screen readers.
  const viewKey = 'id' in view ? `${view.kind}/${view.id}` : view.kind
  const firstView = useRef(viewKey)
  useEffect(() => {
    if (firstView.current === viewKey) return
    firstView.current = ''
    panel.current?.scrollTo(0, 0)
    panel.current?.querySelector('h2')?.focus({ preventScroll: true })
  }, [viewKey])

  const openSpot = useCallback((id: string) => {
    location.hash = `/spot/${id}`
    setView({ kind: 'spot', id })
    setTall(false)
  }, [])
  const openList = () => {
    if (location.hash) history.pushState(null, '', location.pathname)
    setView({ kind: 'list' })
    setTall(false)
  }
  const selected = spots && 'id' in view ? (spots.find((s) => s.id === view.id) ?? null) : null
  const selectedId = selected?.id ?? null
  useEffect(() => {
    if (mapReady && selected) map.current?.goTo(selected, 12)
    // Move only when a different spot is chosen, not each time its data refreshes.
  }, [mapReady, selectedId])

  const put = (spot: Spot) => setSpots((all) => [...(all ?? []).filter((s) => s.id !== spot.id), spot])
  const saved = (text: string) => (spot: Spot) => { setNow(Date.now()); put(spot); openSpot(spot.id); setToast({ text }) }
  const remove = async (spot: Spot) => {
    try {
      await api.remove(spot.id)
      setSpots((all) => (all ?? []).filter((s) => s.id !== spot.id))
      openList()
      setToast({
        text: `${spot.name} removed.`,
        undo: () => api.restore(spot.id).then(saved(`${spot.name} is back.`)).catch((e: Error) => setToast({ text: e.message })),
      })
    } catch (e) {
      setToast({ text: (e as Error).message })
    }
  }
  const locate = () => {
    if (!navigator.geolocation) return setToast({ text: "This browser can't share your location." })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { const p = { lat: coords.latitude, lng: coords.longitude }; setMe(p); setSort('near'); map.current?.goTo(p, 10) },
      () => setToast({ text: "We couldn't get your location. Check that location is allowed for this site." }),
      { timeout: 10_000, maximumAge: 300_000 },
    )
  }

  const shown = useMemo(() => {
    const q = filters.text.trim().toLowerCase()
    return (spots ?? []).filter((s) =>
      (!q || s.name.toLowerCase().includes(q)) && (!filters.open || statusOf(s, now) === 'open') &&
      (!filters.free || s.free === 'yes') && (!filters.accessible || s.accessible === 'yes') && (!filters.type || s.type === filters.type))
  }, [spots, filters, now])
  const listed = useMemo(() => {
    if (sort === 'recent') return shown.filter((s) => s.reports.length).sort((a, b) => b.reports[0].createdAt.localeCompare(a.reports[0].createdAt))
    const from = me ?? center
    return [...shown].sort((a, b) => metersBetween(from, a) - metersBetween(from, b))
  }, [shown, sort, me, center])
  const filtering = filters.open || filters.free || filters.accessible || !!filters.type || !!filters.text.trim()
  const toggle = (key: 'open' | 'free' | 'accessible', label: string) => (
    <button className="chip" aria-pressed={filters[key]} onClick={() => setFilters({ ...filters, [key]: !filters[key] })}>{label}</button>
  )
  const isForm = view.kind === 'add' || view.kind === 'report' || view.kind === 'edit' || view.kind === 'problem'
  const mapSpots = selected && !shown.includes(selected) ? [...shown, selected] : shown

  return (
    <div className="app">
      <header>
        <h1>ODR Finder</h1>
        <span className="stars" aria-hidden="true">{[0, 1, 2, 3].map((i) => <img key={i} src="/star.svg" alt="" />)}</span>
      </header>
      <main>
        <MapView ref={map} spots={mapSpots} now={now} selectedId={selectedId} me={me} placing={view.kind === 'place'} onSelect={openSpot}
          onMove={setCenter} onReady={() => setMapReady(true)} />
        {!isForm && <button className="locate" onClick={locate}><LocateFixed aria-hidden="true" />Near me</button>}

        <aside className="panel" ref={panel} data-size={view.kind === 'place' ? 'small' : isForm || tall ? 'tall' : 'half'} aria-label="Skating spots">
          {!isForm && view.kind !== 'place' && (
            <button className="handle" onClick={() => setTall(!tall)} aria-expanded={tall}>{tall ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}{tall ? 'Show more map' : 'Show more'}</button>
          )}

          {view.kind === 'list' && <>
            <div className="list-head">
              <h2 tabIndex={-1}>Find ice</h2>
              <button className="primary" disabled={!mapReady} onClick={() => setView({ kind: 'place' })}><Plus aria-hidden="true" />Add a spot</button>
            </div>
            <label className="search"><Search aria-hidden="true" /><input type="search" aria-label="Search spots by name" placeholder="Search spots by name" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} /></label>
            <div className="chips" role="group" aria-label="Filters">
              {toggle('open', 'Open now')}{toggle('free', 'Free')}{toggle('accessible', 'Accessible')}
              <select className="chip" aria-label="Type of ice" data-on={!!filters.type || undefined} value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value as VenueType | '' })}>
                <option value="">Any type</option>{Object.entries(VENUE_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div className="tabs" role="group" aria-label="Order">
              <button aria-pressed={sort === 'near'} onClick={() => setSort('near')}>{me ? 'Near you' : 'Near map center'}</button>
              <button aria-pressed={sort === 'recent'} onClick={() => setSort('recent')}>Latest reports</button>
            </div>
            {loadError && <p className="error" role="alert">{loadError} <button className="link" onClick={load}>Try again</button></p>}
            {!spots && !loadError && <p className="hint">Loading spots…</p>}
            {spots && !listed.length && (
              <p className="empty">{filtering ? 'No spots match these filters.' : sort === 'recent' ? 'No reports yet. Be the first to check the ice.' : 'No spots yet.'}{' '}
                {filtering && <button className="link" onClick={() => setFilters({ text: '', open: false, free: false, accessible: false, type: '' })}>Clear filters</button>}</p>
            )}
            <ul className="plain">{listed.map((s) => (
              <li key={s.id}><button className="row" onClick={() => openSpot(s.id)}>
                <StatusIcon status={statusOf(s, now)} />
                <strong>{s.name}</strong>{me && <span className="far">{distance(me, s)}</span>}
                <span>{statusLine(s, now)}</span><span>{summary(s)}</span>
              </button></li>
            ))}</ul>
            <Disclaimer />
          </>}

          {view.kind === 'place' && <section>
            <h2 tabIndex={-1}>Where's the ice?</h2>
            <p>Drag the map until the pin sits on it.</p>
            <div className="actions">
              <button className="primary" onClick={() => { const point = map.current?.center(); if (point) setView({ kind: 'add', point }) }}>Put it here</button>
              <button onClick={openList}>Cancel</button>
            </div>
          </section>}
          {view.kind === 'add' && <AddForm point={view.point} spots={spots ?? []} onOpen={openSpot} onBack={openList} onDone={saved('Spot added. Thanks for sharing it.')} />}

          {'id' in view && !selected && <section>
            <h2 tabIndex={-1}>{spots ? "This spot isn't on the map anymore" : loadError ? "Spots didn't load" : 'Loading…'}</h2>
            {loadError && !spots && <p className="error" role="alert">{loadError} <button className="link" onClick={load}>Try again</button></p>}
            <button onClick={openList}><ArrowLeft aria-hidden="true" />All spots</button>
          </section>}
          {view.kind === 'spot' && selected && <SpotView key={selected.id} spot={selected} now={now} onBack={openList} onRemove={() => remove(selected)} go={(kind) => setView({ kind, id: selected.id })} />}
          {view.kind === 'report' && selected && <ReportForm spot={selected} now={now} onBack={() => openSpot(selected.id)} onDone={saved('Report posted. Thanks for checking.')} />}
          {view.kind === 'edit' && selected && <EditForm spot={selected} onBack={() => openSpot(selected.id)} onDone={saved('Changes saved.')} />}
          {view.kind === 'problem' && selected && <ProblemForm spot={selected} onBack={() => openSpot(selected.id)} onDone={() => { openSpot(selected.id); setToast({ text: "Sent. We'll take a look." }) }} />}
        </aside>
        <div className="toast" role="status">{toast && <p>{toast.text}{toast.undo && <button onClick={() => { toast.undo?.(); setToast(null) }}>Undo</button>}</p>}</div>
      </main>
    </div>
  )
}

function SpotView({ spot, now, onBack, onRemove, go }: {
  spot: Spot; now: number; onBack: () => void; onRemove: () => void; go: (kind: 'report' | 'edit' | 'problem') => void
}) {
  const [confirming, setConfirming] = useState(false)
  const current = currentReport(spot, now)
  const facts: [string, string][] = [
    ['Type', VENUE_TYPES[spot.type]], ['Size', SIZES[spot.size]], ['Entry', feeText(spot) || 'Not sure'],
    ['Reservation', spot.reservation === 'yes' ? 'Needed' : spot.reservation === 'no' ? 'Not needed' : 'Not sure'],
    ['Wheelchair accessible', YES_NO[spot.accessible]], ['Property', 'Public'],
  ]
  if (spot.hours) facts.push(['Hours', spot.hours])
  return (
    <article>
      <button className="link back" onClick={onBack}><ArrowLeft aria-hidden="true" />All spots</button>
      <h2 tabIndex={-1}>{spot.name}</h2>
      <p className="tag">{spot.source === 'official' ? 'Official' : 'Community'} spot</p>
      <div className="status" data-status={current?.status ?? 'none'}>
        <StatusIcon status={current?.status ?? 'none'} />
        <div><strong>{statusLine(spot, now)}</strong>{current && <span>Posted {ago(current.createdAt, now)}</span>}{current?.note && <p>{current.note}</p>}</div>
      </div>
      <button className="primary wide" onClick={() => go('report')}>{current ? (current.status === 'open' ? 'Still open? Update it' : 'Update this report') : 'Report conditions'}</button>
      <Disclaimer />
      <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {spot.notes && <p>{spot.notes}</p>}
      <p className="links">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer">Directions<ExternalLink aria-hidden="true" /></a>
        {spot.link && <a href={spot.link} target="_blank" rel="noreferrer">Official page<ExternalLink aria-hidden="true" /></a>}
      </p>
      <div className="actions small">
        <button onClick={() => go('edit')}>Edit details</button>
        <button onClick={() => go('problem')}>Report a problem</button>
        {confirming ? <><button className="danger" onClick={onRemove}>Yes, remove for everyone</button><button onClick={() => setConfirming(false)}>Keep it</button></> : <button onClick={() => setConfirming(true)}>Remove</button>}
      </div>
    </article>
  )
}
