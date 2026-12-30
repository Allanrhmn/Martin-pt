// Booking: kundens valg af dag og ledig tid, og trænerens formular til selv at lægge et møde ind.
import React, { useMemo, useState } from 'react'
import { book, clashes, clients, freeSlots } from '../data/api'
import { useDb } from '../data/store'
import type { BookingKind } from '../data/types'
import { cap, dayLong, duration, relative, startOfDay, time, toDateInput } from '../lib/util'
import { MonthCalendar, dayKey } from './Dashboard'
import { Avatar, Empty, Field } from './ui'

const PARTS: [string, (hour: number) => boolean][] = [
  ['Formiddag', (h) => h < 12],
  ['Eftermiddag', (h) => h >= 12 && h < 17],
  ['Aften', (h) => h >= 17],
]

/** Månedskalender, hvor dage med ledige tider kan vælges, og tiderne på den valgte dag */
export function SlotPicker(props: { from: Date; days: number; value: string | null; onChange: (iso: string) => void; /** Anbefalet første dag */ highlightFrom?: Date; /** Egne møder, vist som en prik */ booked?: string[] }) {
  const db = useDb()
  const from = startOfDay(props.from).getTime()
  const slots = useMemo(() => freeSlots(db, new Date(from), props.days), [db, from, props.days])
  const [picked, setPicked] = useState<Date | null>(props.value ? new Date(props.value) : null)
  if (!slots.length) return <Empty>Ingen ledige tider lige nu.</Empty>
  const onDay = (d: Date) => slots.filter((s) => dayKey(s) === dayKey(d))
  const preferred = props.highlightFrom ? slots.find((s) => s >= startOfDay(props.highlightFrom!)) : undefined
  // Er dagen blevet fyldt i mellemtiden, vises den første ledige
  const day = picked && onDay(picked).length ? picked : preferred ?? slots[0]!
  return (
    <div className="picker">
      <MonthCalendar free={slots} until={slots[slots.length - 1]} booked={props.booked} selected={day} onPick={setPicked} />
      <div className="picker-times" aria-live="polite">
        <h3>{dayLong(day)}</h3>
        {PARTS.map(([label, fits]) => {
          const list = onDay(day).filter((s) => fits(s.getHours()))
          return (
            list.length > 0 && (
              <div key={label}>
                <p className="small muted">{label}</p>
                <div className="slots">
                  {list.map((s) => (
                    <button key={s.toISOString()} type="button" className="slot" aria-pressed={props.value === s.toISOString()} onClick={() => props.onChange(s.toISOString())}>
                      {time(s)}
                    </button>
                  ))}
                </div>
              </div>
            )
          )
        })}
      </div>
    </div>
  )
}

const LENGTHS = [15, 30, 45, 60, 90, 120]

/** Træneren lægger selv et møde ind. Han kan vælge alle tidspunkter, også uden for de faste ledige tider. */
export function MeetingForm({ clientId, date, onDone }: { /** Fast kunde. Uden den vælges kunden i formularen */ clientId?: string; date?: Date; onDone: (text: string, start: Date) => void }) {
  const db = useDb()
  const all = clients(db).slice().sort((a, b) => a.name.localeCompare(b.name, 'da'))
  const [who, setWho] = useState(clientId ?? '')
  const [kind, setKind] = useState<BookingKind>('Træning')
  const [on, setOn] = useState(() => toDateInput((date ?? new Date()).toISOString()))
  const [at, setAt] = useState('')
  const [minutes, setMinutes] = useState(db.settings.slotMinutes)
  const [note, setNote] = useState('')
  const start = on && at ? new Date(`${on}T${at}`) : null
  const past = !!start && start.getTime() < Date.now()
  const clash = start ? clashes(db, start, minutes) : []
  const chosen = all.find((c) => c.id === who)
  // Hedder to kunder det samme, står mailen med, så de kan kendes fra hinanden
  const optionName = (c: (typeof all)[number]) => (all.filter((x) => x.name === c.name).length > 1 ? `${c.name} (${c.email})` : c.name)
  const name = (id: string) => db.profiles.find((p) => p.id === id)?.name ?? 'en anden kunde'
  const ready = !!who && !!start && !past
  if (!clientId && !all.length) return <Empty>Du har ingen kunder endnu. Når en kunde er oprettet, kan du lægge møder ind.</Empty>
  return (
    <form
      className="stack meet-form"
      onSubmit={(e) => {
        e.preventDefault()
        if (!ready) return
        book(who, start, kind, note, 0, minutes)
        setAt('')
        setNote('')
        onDone(`${cap(kind)} med ${name(who).split(' ')[0]} er lagt ind ${relative(start.toISOString())}`, start)
      }}
    >
      {!clientId && (
        <Field label="Kunde">
          <span className="meet-who">
            {chosen && <Avatar name={chosen.name} photo={chosen.photo} size={36} />}
            <select id="mf-client" required value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="" disabled>
                Vælg kunde
              </option>
              {all.map((c) => (
                <option key={c.id} value={c.id}>
                  {optionName(c)}
                </option>
              ))}
            </select>
          </span>
        </Field>
      )}
      <div className="toggle-group" role="group" aria-label="Type">
        {(['Træning', 'Videokald', 'Opfølgning', 'Opstartsmøde'] as BookingKind[]).map((k) => (
          <button key={k} type="button" className="toggle" aria-pressed={kind === k} onClick={() => setKind(k)}>
            {k}
          </button>
        ))}
      </div>
      <Field label="Dato">
        <input id="mf-date" type="date" required min={toDateInput(new Date().toISOString())} value={on} onChange={(e) => setOn(e.target.value)} />
      </Field>
      <div className="meet-when">
        <Field label="Starter kl.">
          <input id="mf-time" type="time" required value={at} onChange={(e) => setAt(e.target.value)} />
        </Field>
        <Field label="Varer">
          <select id="mf-length" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[...new Set([...LENGTHS, db.settings.slotMinutes])].sort((a, b) => a - b).map((m) => (
              <option key={m} value={m}>
                {duration(m)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="Note" hint="valgfri, kunden kan se den">
        <textarea id="mf-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Fx hvor I mødes" />
      </Field>
      {past && <p className="error">Tidspunktet er allerede gået. Vælg et senere.</p>}
      {!past && clash.length > 0 && (
        <p className="error">
          Du har allerede et møde med {name(clash[0]!.clientId)} kl. {time(clash[0]!.start)} den dag.
        </p>
      )}
      <div>
        <button className="btn" disabled={!ready}>
          {!past && clash.length > 0 ? 'Læg ind alligevel' : 'Læg mødet ind'}
        </button>
      </div>
    </form>
  )
}
