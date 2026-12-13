import type { Point, Spot, SpotDetails } from '../shared/spots.ts'

export interface ReportInput { status: 'open' | 'closed'; endsAt: string; note: string }
export interface NewSpot {
  name: string; point: Point; details: SpotDetails; publicProperty: boolean; notDuplicate: boolean; report?: ReportInput
}
export class ApiError extends Error {
  nearby?: Spot[]
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/spots${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError("Can't reach ODR Finder. Check your connection and try again.")
  }
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    const error = new ApiError(data?.error ?? (res.status === 429 ? 'Too many changes at once. Wait a minute and try again.' : 'Something went wrong on our side.'))
    error.nearby = data?.nearby
    throw error
  }
  return data as T
}
const spot = (r: { spot: Spot }) => r.spot

export const api = {
  list: () => call<{ spots: Spot[] }>('').then((r) => r.spots),
  create: (input: NewSpot) => call<{ spot: Spot }>('', 'POST', input).then(spot),
  edit: (id: string, name: string, details: SpotDetails) => call<{ spot: Spot }>(`/${id}`, 'PATCH', { name, details }).then(spot),
  report: (id: string, report: ReportInput, details: SpotDetails) => call<{ spot: Spot }>(`/${id}/reports`, 'POST', { report, details }).then(spot),
  remove: (id: string) => call<{ spot: Spot }>(`/${id}`, 'DELETE').then(spot),
  restore: (id: string) => call<{ spot: Spot }>(`/${id}/restore`, 'POST').then(spot),
}
