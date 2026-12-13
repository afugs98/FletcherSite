import { currentReport, metersBetween, SIZES, VENUE_TYPES, type Point, type Spot } from '../shared/spots.ts'

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const useKm = /-CA$/i.test(navigator.language)

export const time = (iso: string) => clock.format(new Date(iso))
export function ago(iso: string, now: number): string {
  const min = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000))
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min ago`
  const hr = Math.round(min / 60)
  if (hr < 24) return `${hr} hr ago`
  const days = Math.round(hr / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}
export function distance(from: Point, to: Point): string {
  const n = metersBetween(from, to) / (useKm ? 1000 : 1609.344)
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} ${useKm ? 'km' : 'mi'}`
}
export function statusLine(spot: Spot, now: number): string {
  const r = currentReport(spot, now)
  if (r) return `Reported ${r.status === 'open' ? 'open' : 'closed or unsafe'} until ${time(r.endsAt)}`
  return spot.reports[0] ? `No recent report. Last one ${ago(spot.reports[0].createdAt, now)}` : 'No recent report'
}
export const feeText = (s: Spot) => (s.free === 'yes' ? 'Free' : s.fee || (s.free === 'no' ? 'Entry fee' : ''))
export const summary = (s: Spot) =>
  [VENUE_TYPES[s.type], SIZES[s.size], s.free === 'yes' ? 'Free' : s.free === 'no' ? 'Entry fee' : ''].filter(Boolean).join(' · ')
