import { useId, useState, type ReactNode } from 'react'
import { LIMITS, MAX_REPORT_MS, SIZES, VENUE_TYPES, YES_NO, type SpotDetails } from '../shared/spots.ts'
import { time } from './format.ts'

export const BLANK: SpotDetails = { type: 'lake', size: 'medium', free: 'unknown', fee: '', accessible: 'unknown', reservation: 'unknown', hours: '', notes: '' }
export const pickDetails = ({ type, size, free, fee, accessible, reservation, hours, notes }: SpotDetails): SpotDetails =>
  ({ type, size, free, fee, accessible, reservation, hours, notes })

export function Choice<T extends string>({ label, options, value, onChange, tone }: {
  label: string; options: Record<T, string>; value: T | null; onChange: (v: T) => void; tone?: 'status'
}) {
  const name = useId()
  return (
    <fieldset className="choice" data-tone={tone}>
      <legend>{label}</legend>
      <div>
        {(Object.keys(options) as T[]).map((k) => (
          <label key={k} data-value={k}>
            <input type="radio" name={name} checked={value === k} onChange={() => onChange(k)} required />
            <span>{options[k]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Text({ label, hint, value, onChange, max, long, required }: {
  label: string; hint?: string; value: string; onChange: (v: string) => void; max: number; long?: boolean; required?: boolean
}) {
  const props = { value, maxLength: max, required, placeholder: hint, onChange: (e: { target: { value: string } }) => onChange(e.target.value) }
  return <label className="text"><span>{label}</span>{long ? <textarea rows={3} {...props} /> : <input type="text" autoComplete="off" {...props} />}</label>
}

export function DetailFields({ value, onChange }: { value: SpotDetails; onChange: (d: SpotDetails) => void }) {
  const set = <K extends keyof SpotDetails>(key: K) => (v: SpotDetails[K]) => onChange({ ...value, [key]: v })
  return (
    <>
      <Choice label="Type of ice" options={VENUE_TYPES} value={value.type} onChange={set('type')} />
      <Choice label="Size" options={SIZES} value={value.size} onChange={set('size')} />
      <Choice label="Free to skate" options={YES_NO} value={value.free} onChange={set('free')} />
      {value.free !== 'yes' && <Text label="Entry fee (optional)" hint="$15 per person" value={value.fee} onChange={set('fee')} max={LIMITS.fee} />}
      <Choice label="Reservation needed" options={YES_NO} value={value.reservation} onChange={set('reservation')} />
      <Choice label="Wheelchair accessible" options={YES_NO} value={value.accessible} onChange={set('accessible')} />
      <Text label="Hours (optional)" hint="Park closes at sunset" value={value.hours} onChange={set('hours')} max={LIMITS.hours} />
      <Text label="Notes (optional)" hint="Parking, best way in, lights at night" value={value.notes} onChange={set('notes')} max={LIMITS.notes} long />
    </>
  )
}

/** Picks an end time: 1 to 4 hours from now, or a clock time such as when the park closes. Starts empty on purpose. */
export function EndTime({ value, onChange }: { value: string | null; onChange: (iso: string | null) => void }) {
  const name = useId()
  const [pick, setPick] = useState<number | 'clock' | null>(null)
  const [tooFar, setTooFar] = useState(false)
  const hours = (h: number) => { setPick(h); setTooFar(false); onChange(new Date(Date.now() + h * 3_600_000).toISOString()) }
  const clock = (v: string) => {
    if (!v) return onChange(null)
    const [h, m] = v.split(':').map(Number)
    const d = new Date()
    d.setHours(h, m, 0, 0)
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1)
    const ok = d.getTime() - Date.now() <= MAX_REPORT_MS
    setTooFar(!ok)
    onChange(ok ? d.toISOString() : null)
  }
  return (
    <fieldset className="choice">
      <legend>How long is this good for?</legend>
      <div>
        {[1, 2, 3, 4].map((h) => (
          <label key={h}><input type="radio" name={name} required checked={pick === h} onChange={() => hours(h)} /><span>{h} hr</span></label>
        ))}
        <label><input type="radio" name={name} required checked={pick === 'clock'} onChange={() => { setPick('clock'); onChange(null) }} /><span>Until…</span></label>
      </div>
      {pick === 'clock' && <label className="text"><span>End time</span><input type="time" required onChange={(e) => clock(e.target.value)} /></label>}
      <p className={tooFar ? 'error' : 'hint'} role={tooFar ? 'alert' : undefined}>
        {tooFar ? 'Pick a time within the next 4 hours.' : value ? `Ends at ${time(value)}. After that, the spot shows no recent report.` : 'If the place closes sooner, end it then. 4 hours at most.'}
      </p>
    </fieldset>
  )
}

export const Disclaimer = () => (
  <p className="disclaimer">
    Reports come from other skaters and can be wrong. Ice changes quickly. Always follow posted signs and local rules, and check the ice yourself. You skate at your own risk.
  </p>
)

export function Form({ title, submit, busy, error, onSubmit, onBack, children }: {
  title: string; submit: string; busy: boolean; error: string; onSubmit: () => void; onBack: () => void; children: ReactNode
}) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!busy) onSubmit() }}>
      <h2 tabIndex={-1}>{title}</h2>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions">
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : submit}</button>
        <button type="button" onClick={onBack}>Cancel</button>
      </div>
    </form>
  )
}
