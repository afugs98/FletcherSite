import { describe, expect, it } from 'vitest'
import { MAX_REPORT_MS, metersBetween, nearbySpots, parseDetails, parseReport, statusOf, type Report } from '../shared/spots.ts'

const now = Date.parse('2026-12-13T18:00:00Z')
const at = (ms: number) => new Date(now + ms).toISOString()
const HOUR = 3_600_000
const report = (status: Report['status'], ends: number): Report => ({ id: 'r', status, note: '', createdAt: at(0), endsAt: at(ends) })

describe('reports', () => {
  it('counts only until the end time', () => {
    const spot = { reports: [report('open', HOUR)] }
    expect(statusOf(spot, now + HOUR - 1)).toBe('open')
    expect(statusOf(spot, now + HOUR)).toBe('none')
  })
  it('does not bring back an older report when the newest one ends', () => {
    const spot = { reports: [report('closed', HOUR), report('open', 3 * HOUR)] }
    expect(statusOf(spot, now)).toBe('closed')
    expect(statusOf(spot, now + 2 * HOUR)).toBe('none')
  })
  it('never lasts longer than 4 hours', () => {
    expect(() => parseReport({ status: 'open', endsAt: at(5 * HOUR) }, now)).toThrow('4 hours')
    const slack = parseReport({ status: 'open', endsAt: at(MAX_REPORT_MS + 30_000) }, now)
    expect(Date.parse(slack.endsAt) - now).toBe(MAX_REPORT_MS)
  })
  it('needs a status and a future end time', () => {
    expect(() => parseReport({ status: 'open' }, now)).toThrow('when this report ends')
    expect(() => parseReport({ status: 'open', endsAt: at(-HOUR) }, now)).toThrow('at least 5 minutes')
    expect(() => parseReport({ status: 'safe', endsAt: at(HOUR) }, now)).toThrow('open or closed')
  })
})

describe('spots', () => {
  const lake = { lat: 39.6318763, lng: -105.3270237 }
  it('finds close duplicates only', () => {
    expect(nearbySpots({ lat: 39.633, lng: -105.328 }, [lake])).toHaveLength(1)
    expect(nearbySpots({ lat: 39.7269, lng: -105.6918 }, [lake])).toHaveLength(0)
    expect(metersBetween(lake, lake)).toBe(0)
  })
  it('rejects unknown choices and long text', () => {
    const ok = { type: 'pond', size: 'small', free: 'yes', fee: '$5', accessible: 'unknown', reservation: 'no', hours: '', notes: '' }
    expect(parseDetails(ok).fee).toBe('')
    expect(() => parseDetails({ ...ok, type: 'toString' })).toThrow('type of ice')
    expect(() => parseDetails({ ...ok, notes: 'x'.repeat(401) })).toThrow('400')
  })
})
