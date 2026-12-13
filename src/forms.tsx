import { useState } from 'react'
import { currentReport, LIMITS, nearbySpots, type Point, type Spot } from '../shared/spots.ts'
import { api, ApiError, type ReportInput } from './api.ts'
import { BLANK, Choice, DetailFields, Disclaimer, EndTime, Form, pickDetails, Text } from './fields.tsx'
import { summary } from './format.ts'

const STATUS = { open: 'Open', closed: 'Closed or unsafe' }

function useSave<T>(onDone: (result: T) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (work: () => Promise<T>, onError?: (e: unknown) => boolean) => {
    setBusy(true)
    setError('')
    try {
      onDone(await work())
    } catch (e) {
      setBusy(false)
      if (!onError?.(e)) setError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.')
    }
  }
  return { busy, error, save }
}

export function ReportForm({ spot, now, onDone, onBack }: { spot: Spot; now: number; onDone: (s: Spot) => void; onBack: () => void }) {
  const [last] = useState(() => currentReport(spot, now))
  const [status, setStatus] = useState<ReportInput['status'] | null>(last?.status ?? null)
  const [note, setNote] = useState(last?.note ?? '')
  const [endsAt, setEndsAt] = useState<string | null>(null)
  const [details, setDetails] = useState(() => pickDetails(spot))
  const [checked, setChecked] = useState(false)
  const { busy, error, save } = useSave(onDone)
  return (
    <Form title={last ? `Update ${spot.name}` : `Report on ${spot.name}`} submit="Post report" busy={busy} error={error} onBack={onBack}
      onSubmit={() => { if (status && endsAt) save(() => api.report(spot.id, { status, endsAt, note }, details)) }}>
      <Choice label="What did you find?" options={STATUS} value={status} onChange={setStatus} tone="status" />
      <EndTime value={endsAt} onChange={setEndsAt} />
      <Text label="Ice conditions (optional)" hint="Smooth near the dock, snow on the far side" value={note} onChange={setNote} max={LIMITS.reportNote} long />
      <h3>Check the details</h3>
      <p className="hint">Fix anything that has changed since the last report.</p>
      <DetailFields value={details} onChange={setDetails} />
      <label className="check"><input type="checkbox" required checked={checked} onChange={(e) => setChecked(e.target.checked)} /><span>I checked these details, and they're right for now.</span></label>
      <Disclaimer />
    </Form>
  )
}

export function EditForm({ spot, onDone, onBack }: { spot: Spot; onDone: (s: Spot) => void; onBack: () => void }) {
  const [name, setName] = useState(spot.name)
  const [details, setDetails] = useState(() => pickDetails(spot))
  const { busy, error, save } = useSave(onDone)
  return (
    <Form title={`Edit ${spot.name}`} submit="Save changes" busy={busy} error={error} onBack={onBack} onSubmit={() => save(() => api.edit(spot.id, name, details))}>
      <Text label="Name" value={name} onChange={setName} max={LIMITS.name} required />
      <DetailFields value={details} onChange={setDetails} />
    </Form>
  )
}

export function AddForm({ point, spots, onDone, onBack, onOpen }: {
  point: Point; spots: Spot[]; onDone: (s: Spot) => void; onBack: () => void; onOpen: (id: string) => void
}) {
  const [nearby, setNearby] = useState(() => nearbySpots(point, spots))
  const [notDuplicate, setNotDuplicate] = useState(false)
  const [name, setName] = useState('')
  const [details, setDetails] = useState(BLANK)
  const [publicProperty, setPublic] = useState(false)
  const [status, setStatus] = useState<'open' | 'closed' | 'none' | null>(null)
  const [endsAt, setEndsAt] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const { busy, error, save } = useSave(onDone)

  if (nearby.length && !notDuplicate)
    return (
      <section>
        <h2 tabIndex={-1}>Is it one of these?</h2>
        <p>{nearby.length === 1 ? 'This spot is' : 'These spots are'} already on the map close to your pin. Reporting on an existing spot keeps everyone in one place.</p>
        <ul className="plain">{nearby.map((s) => <li key={s.id}><button className="row" onClick={() => onOpen(s.id)}><strong>{s.name}</strong><span>{summary(s)}</span></button></li>)}</ul>
        <div className="actions"><button onClick={() => setNotDuplicate(true)}>No, add a new spot</button><button onClick={onBack}>Cancel</button></div>
      </section>
    )
  const reporting = status === 'open' || status === 'closed'
  return (
    <Form title="Add a spot" submit="Add spot" busy={busy} error={error} onBack={onBack}
      onSubmit={() => {
        if (reporting && !endsAt) return
        save(
          () => api.create({ name, point, details, publicProperty, notDuplicate, report: reporting && endsAt ? { status, endsAt, note } : undefined }),
          (e) => { if (e instanceof ApiError && e.nearby) { setNearby(e.nearby); return true } return false },
        )
      }}>
      <Text label="Name" hint="Sloan's Lake" value={name} onChange={setName} max={LIMITS.name} required />
      <label className="check"><input type="checkbox" required checked={publicProperty} onChange={(e) => setPublic(e.target.checked)} /><span>This is natural ice on public property.</span></label>
      <DetailFields value={details} onChange={setDetails} />
      <h3>Conditions right now</h3>
      <Choice label="Is it open for skating?" options={{ ...STATUS, none: "Haven't checked" }} value={status} onChange={setStatus} tone="status" />
      {reporting && <>
        <EndTime value={endsAt} onChange={setEndsAt} />
        <Text label="Ice conditions (optional)" value={note} onChange={setNote} max={LIMITS.reportNote} long />
      </>}
      <Disclaimer />
    </Form>
  )
}

const REASONS = ['Shown open but it is closed or unsafe', 'Wrong name, place or details', 'Duplicate spot', 'Not public property', 'Something else']

export function ProblemForm({ spot, onDone, onBack }: { spot: Spot; onDone: () => void; onBack: () => void }) {
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [website, setWebsite] = useState('')
  const { busy, error, save } = useSave<void>(onDone)
  const send = async () => {
    // Field names must match the hidden "spot-problem" form in index.html.
    const body = new URLSearchParams({ 'form-name': 'spot-problem', 'spot-name': spot.name, 'spot-id': spot.id, reason, notes, website })
    const res = await fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body }).catch(() => null)
    if (!res?.ok) throw new ApiError("Your report didn't go through. Try again in a minute.")
  }
  return (
    <Form title={`Report a problem with ${spot.name}`} submit="Send" busy={busy} error={error} onBack={onBack} onSubmit={() => save(send)}>
      <p>This goes to the people who run ODR Finder. If the ice is dangerous right now, also post a "Closed or unsafe" report so others see it.</p>
      <label className="text"><span>What's wrong?</span>
        <select required value={reason} onChange={(e) => setReason(e.target.value)}><option value="" disabled>Choose a reason</option>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
      </label>
      <Text label="Details (optional)" value={notes} onChange={setNotes} max={600} long />
      <label className="trap" aria-hidden="true">Leave this empty<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
    </Form>
  )
}
