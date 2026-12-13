// Rules shared by the website and the server, so both always agree.

export const VENUE_TYPES = { lake: 'Lake', pond: 'Pond', river: 'River or canal', flooded: 'Flooded field' } as const
export const SIZES = { small: 'Small', medium: 'Medium', large: 'Large' } as const
export const YES_NO = { yes: 'Yes', no: 'No', unknown: 'Not sure' } as const

export type VenueType = keyof typeof VENUE_TYPES
export type Size = keyof typeof SIZES
export type YesNo = keyof typeof YES_NO

export const MAX_REPORT_MS = 4 * 60 * 60 * 1000
export const MIN_REPORT_MS = 5 * 60 * 1000
/** New pins this close to an existing one trigger the "is it one of these?" check. */
export const DUPLICATE_METERS = 500
export const LIMITS = { name: 80, fee: 60, hours: 80, notes: 400, reportNote: 280 } as const

export interface SpotDetails {
  type: VenueType
  size: Size
  /** Free text such as "$15 per person". Empty means not known. */
  fee: string
  free: YesNo
  accessible: YesNo
  reservation: YesNo
  hours: string
  notes: string
}
export interface Report {
  id: string
  status: 'open' | 'closed'
  createdAt: string
  endsAt: string
  note: string
}
export interface Spot extends SpotDetails {
  id: string
  name: string
  lat: number
  lng: number
  source: 'community' | 'official'
  link?: string
  createdAt: string
  updatedAt: string
  /** Newest first. */
  reports: Report[]
}
export type SpotStatus = 'open' | 'closed' | 'none'

/** The newest report decides, and only until its end time. */
export function currentReport(spot: Pick<Spot, 'reports'>, now: number): Report | null {
  const latest = spot.reports[0]
  return latest && Date.parse(latest.endsAt) > now ? latest : null
}
export const statusOf = (spot: Pick<Spot, 'reports'>, now: number): SpotStatus => currentReport(spot, now)?.status ?? 'none'

export interface Point { lat: number; lng: number }
export function metersBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(h)))
}
export const nearbySpots = <T extends Point>(point: Point, spots: T[]): T[] =>
  spots
    .filter((s) => metersBetween(point, s) <= DUPLICATE_METERS)
    .sort((a, b) => metersBetween(point, a) - metersBetween(point, b))

/** A problem with what someone typed; the message is shown to them as is. */
export class InputError extends Error {}

type Raw = Record<string, unknown>
const asObject = (v: unknown): Raw => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new InputError('That request was not readable.')
  return v as Raw
}
const text = (v: unknown, max: number, label: string): string => {
  if (v === undefined || v === null) return ''
  if (typeof v !== 'string') throw new InputError(`${label} must be text.`)
  const s = v.trim()
  if (s.length > max) throw new InputError(`${label} must be ${max} characters or fewer.`)
  return s
}
const oneOf = <T extends string>(v: unknown, options: Record<T, string>, label: string): T => {
  if (typeof v !== 'string' || !Object.hasOwn(options, v)) throw new InputError(`Choose an option for ${label}.`)
  return v as T
}

export function parseDetails(input: unknown): SpotDetails {
  const r = asObject(input)
  const free = oneOf(r.free, YES_NO, 'free to skate')
  return {
    type: oneOf(r.type, VENUE_TYPES, 'type of ice'),
    size: oneOf(r.size, SIZES, 'size'),
    free,
    fee: free === 'yes' ? '' : text(r.fee, LIMITS.fee, 'Entry fee'),
    accessible: oneOf(r.accessible, YES_NO, 'accessible'),
    reservation: oneOf(r.reservation, YES_NO, 'reservation needed'),
    hours: text(r.hours, LIMITS.hours, 'Hours'),
    notes: text(r.notes, LIMITS.notes, 'Notes'),
  }
}
export function parseName(v: unknown): string {
  const name = text(v, LIMITS.name, 'Name')
  if (name.length < 2) throw new InputError('Give the spot a name.')
  return name
}
export function parsePoint(input: unknown): Point {
  const { lat, lng } = asObject(input)
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180))
    throw new InputError('Pick a place on the map.')
  return { lat, lng }
}
export function parseReport(input: unknown, now: number): Omit<Report, 'id'> {
  const r = asObject(input)
  const status = oneOf(r.status, { open: '', closed: '' }, 'open or closed')
  const ends = typeof r.endsAt === 'string' ? Date.parse(r.endsAt) : NaN
  if (Number.isNaN(ends)) throw new InputError('Choose when this report ends.')
  if (ends - now < MIN_REPORT_MS - 60_000) throw new InputError('Choose an end time at least 5 minutes from now.')
  // One minute of slack for clocks that differ slightly, then held to the 4-hour maximum.
  if (ends - now > MAX_REPORT_MS + 60_000) throw new InputError('A report can last 4 hours at most.')
  return {
    status,
    note: text(r.note, LIMITS.reportNote, 'Note'),
    createdAt: new Date(now).toISOString(),
    endsAt: new Date(Math.min(ends, now + MAX_REPORT_MS)).toISOString(),
  }
}
