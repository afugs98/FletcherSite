import type { Config, Context } from '@netlify/functions'
import { InputError, nearbySpots, parseDetails, parseName, parsePoint, parseReport, type Report } from '../../shared/spots.ts'
import { openStore, type StoredSpot } from '../lib/store.ts'

const fail = (status: number, error: string, extra = {}) => Response.json({ error, ...extra }, { status })
const makeReport = (input: unknown, now: number): Report => ({ id: crypto.randomUUID(), ...parseReport(input, now) })

export default async (req: Request, context: Context) => {
  // Only our own pages may write. Browsers always send Origin on these requests.
  const origin = req.headers.get('origin')
  if (origin && origin !== new URL(req.url).origin) return fail(403, 'Changes can only be made from ODR Finder.')

  try {
    const raw = await req.text()
    if (raw.length > 10_000) return fail(413, 'That is too much text.')
    let body: Record<string, unknown> = {}
    if (raw) {
      try {
        body = JSON.parse(raw)
      } catch {
        throw new InputError('That request was not readable.')
      }
      if (typeof body !== 'object' || body === null) throw new InputError('That request was not readable.')
    }
    const { id, action } = context.params
    const store = openStore(context)
    const now = Date.now()
    const stamp = new Date(now).toISOString()

    if (!id) {
      if (req.method !== 'POST') return fail(405, 'Not supported.')
      if (body.publicProperty !== true) throw new InputError('Confirm that this is public property.')
      const spot: StoredSpot = {
        ...parseDetails(body.details), ...parsePoint(body.point), name: parseName(body.name),
        id: crypto.randomUUID(), source: 'community', createdAt: stamp, updatedAt: stamp,
        reports: body.report ? [makeReport(body.report, now)] : [],
      }
      if (body.notDuplicate !== true) {
        const nearby = nearbySpots(spot, await store.visible())
        if (nearby.length) return fail(409, 'There is already a spot close to here.', { nearby })
      }
      await store.create(spot)
      return Response.json({ spot }, { status: 201 })
    }

    let edit: (s: StoredSpot) => StoredSpot
    if (action === 'reports' && req.method === 'POST') {
      // A report always carries the details too: the person has just rechecked them.
      const details = parseDetails(body.details)
      const report = makeReport(body.report, now)
      edit = (s) => ({ ...s, ...details, updatedAt: stamp, reports: [report, ...s.reports] })
    } else if (action === 'restore' && req.method === 'POST') {
      edit = ({ removedAt: _, ...s }) => ({ ...s, updatedAt: stamp })
    } else if (!action && req.method === 'PATCH') {
      const details = parseDetails(body.details)
      const name = parseName(body.name)
      edit = (s) => ({ ...s, ...details, name, updatedAt: stamp })
    } else if (!action && req.method === 'DELETE') {
      edit = (s) => ({ ...s, removedAt: stamp })
    } else return fail(404, 'Not found.')

    const spot = await store.change(id, (s) => {
      if (s.removedAt && action !== 'restore') throw new InputError('This spot was removed.')
      return edit(s)
    })
    return spot ? Response.json({ spot }) : fail(404, 'This spot no longer exists.')
  } catch (e) {
    if (e instanceof InputError) return fail(400, e.message)
    console.error(e)
    return fail(500, 'Something went wrong on our side. Try again.')
  }
}

export const config: Config = {
  path: ['/api/spots', '/api/spots/:id', '/api/spots/:id/:action'],
  method: ['POST', 'PATCH', 'DELETE'],
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}
