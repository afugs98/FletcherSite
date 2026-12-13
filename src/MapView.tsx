import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import type { Map as MapboxMap, Marker } from 'mapbox-gl'
import { statusOf, type Point, type Spot } from '../shared/spots.ts'

const TOKEN = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined
// Denver and the foothills, with both launch lakes in view.
const START = { center: [-105.45, 39.7] as [number, number], zoom: 9.2 }
// On phones the panel covers the bottom half, so the map aims for the space above it.
const isPhone = () => window.matchMedia('(max-width: 799px)').matches
const STATUS_LABEL = { open: 'reported open', closed: 'reported closed or unsafe', none: 'no recent report' }
const ICON = {
  open: '<path d="m9.5 16.5 4.5 4.5 8.5-9"/>',
  closed: '<path d="m11 11 10 10M21 11 11 21"/>',
  none: '<path d="M10.5 16h11"/>',
}
const pinSvg = (status: keyof typeof ICON) =>
  `<svg viewBox="0 0 32 42" aria-hidden="true"><path class="pin-body" d="M16 1C7.7 1 1 7.6 1 15.8 1 26.5 16 41 16 41s15-14.5 15-25.2C31 7.6 24.3 1 16 1Z"/><g class="pin-icon">${ICON[status]}</g></svg>`

export interface MapHandle {
  center: () => Point | null
  goTo: (p: Point, zoom?: number) => void
}
interface Props {
  ref: Ref<MapHandle>
  spots: Spot[]
  now: number
  selectedId: string | null
  me: Point | null
  placing: boolean
  onSelect: (id: string) => void
  onMove: (center: Point) => void
  onReady: () => void
}

export function MapView({ ref, spots, now, selectedId, me, placing, onSelect, onMove, onReady }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapboxMap | null>(null)
  const [lib, setLib] = useState<typeof import('mapbox-gl').default | null>(null)
  const [problem, setProblem] = useState(TOKEN ? '' : 'missing')
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLButtonElement; status: string }>())
  const callbacks = useRef({ onSelect, onMove, onReady })
  useEffect(() => { callbacks.current = { onSelect, onMove, onReady } })

  useEffect(() => {
    if (!TOKEN || !box.current) return
    const pins = markers.current
    let gone = false
    let made: MapboxMap | undefined
    Promise.all([import('mapbox-gl'), import('mapbox-gl/dist/mapbox-gl.css')])
      .then(([{ default: mapboxgl }]) => {
        if (gone || !box.current) return
        const m = new mapboxgl.Map({ container: box.current, accessToken: TOKEN, style: 'mapbox://styles/mapbox/outdoors-v12', ...START, attributionControl: false })
        made = m
        if (isPhone()) { m.setZoom(8.8); m.panBy([0, window.innerHeight * 0.2], { duration: 0 }) }
        m.addControl(new mapboxgl.AttributionControl({ compact: true }), 'top-left')
        m.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right')
        m.on('error', (e) => {
          const status = (e.error as { status?: number }).status
          if (status === 401 || status === 403) setProblem('refused')
        })
        m.on('moveend', () => callbacks.current.onMove(m.getCenter()))
        m.once('style.load', () => callbacks.current.onReady())
        setLib(() => mapboxgl)
        setMap(m)
      })
      .catch(() => !gone && setProblem('failed'))
    return () => {
      gone = true
      pins.clear()
      made?.remove()
      setMap(null)
    }
  }, [])

  useImperativeHandle(ref, () => ({
    center: () => {
      if (!map) return null
      const { lat, lng } = map.getCenter().wrap()
      return { lat, lng }
    },
    goTo: (p, zoom) => {
      map?.flyTo({ center: p, zoom: Math.max(zoom ?? 0, map.getZoom()), offset: [0, isPhone() ? -window.innerHeight * 0.2 : 0], duration: 900 })
    },
  }), [map])

  useEffect(() => {
    if (!map || !lib) return
    const pins = markers.current
    const ids = new Set(spots.map((s) => s.id))
    for (const [id, pin] of pins) if (!ids.has(id)) { pin.marker.remove(); pins.delete(id) }
    for (const s of spots) {
      let pin = pins.get(s.id)
      if (!pin) {
        const el = document.createElement('button')
        el.type = 'button'
        el.className = 'pin'
        el.addEventListener('click', (e) => { e.stopPropagation(); callbacks.current.onSelect(s.id) })
        pin = { el, status: '', marker: new lib.Marker({ element: el, anchor: 'bottom' }).setLngLat(s).addTo(map) }
        pins.set(s.id, pin)
      }
      const status = statusOf(s, now)
      if (pin.status !== status) { pin.el.innerHTML = pinSvg(status); pin.el.dataset.status = status; pin.status = status }
      pin.el.setAttribute('aria-label', `${s.name}, ${STATUS_LABEL[status]}`)
      pin.el.title = s.name
      pin.el.toggleAttribute('data-selected', s.id === selectedId)
    }
  }, [map, lib, spots, now, selectedId])

  useEffect(() => {
    if (!map || !lib || !me) return
    const el = document.createElement('div')
    el.className = 'me'
    const marker = new lib.Marker({ element: el }).setLngLat(me).addTo(map)
    el.setAttribute('aria-label', 'You are here')
    return () => { marker.remove() }
  }, [map, lib, me])

  useEffect(() => {
    // Bring what was in view above the panel under the placement pin.
    if (map && placing && isPhone()) map.panBy([0, -window.innerHeight * 0.2], { duration: 300 })
  }, [map, placing])

  return (
    <div className="map" data-placing={placing || undefined}>
      <div ref={box} className="map-canvas" />
      {placing && <div className="crosshair" aria-hidden="true" data-status="new" dangerouslySetInnerHTML={{ __html: pinSvg('none') }} />}
      {problem && (
        <div className="map-problem" role="status">
          <strong>The map isn't available right now</strong>
          <p>You can still use the list of spots.</p>
          {import.meta.env.DEV && (
            <p>{problem === 'missing' ? 'Local setup: add your Mapbox token to the .env file, then restart npm run dev.' : problem === 'refused' ? "Local setup: Mapbox refused this token. Check that it's right and allows localhost." : 'The map code did not load.'}</p>
          )}
        </div>
      )}
    </div>
  )
}
