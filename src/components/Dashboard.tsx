// Byggeklodser til forsiderne i appen: store tal-kort, fremskridtskort, månedskalender og en tidsplan.
import React, { useState } from 'react'
import { Icon } from './icons'
import { cap, cls, dayLong, startOfDay } from '../lib/util'

export type Tint = 'sage' | 'butter' | 'lilac' | 'blush' | 'sand'

/** Lille widget: farvet ikon og navn øverst, tallet nederst */
export function StatTile({ label, icon, value, sub, tint, onClick }: { label: string; icon: string; value: React.ReactNode; sub?: string; tint: Tint; onClick?: () => void }) {
  const body = (
    <>
      <span className="dt-label">
        <span className="dt-ico"><Icon name={icon} size={16} /></span>
        {label}
      </span>
      <span className="dt-value">{value}</span>
      {sub && <span className="dt-sub">{sub}</span>}
    </>
  )
  return onClick ? (
    <button type="button" className={`dash-tile tint-${tint}`} onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className={`dash-tile tint-${tint}`}>{body}</div>
  )
}

export function ProgressCard({ title, meta, value, max, onClick }: { title: string; meta?: string; value?: number; max?: number; onClick?: () => void }) {
  const pct = max ? Math.max(0, Math.min(100, ((value ?? 0) / max) * 100)) : null
  return (
    <button type="button" className="dash-progress" onClick={onClick} disabled={!onClick}>
      <span className="dp-title">{title}</span>
      {meta && <span className="dp-meta">{meta}</span>}
      {pct != null && (
        <span className="dp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
  )
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const fMonth = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric' })
const WEEKDAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn']

/**
 * Månedskalender. `done` = dage med gennemført træning (farvet), `booked` = dage med møde (mørk).
 * Dagen i dag har en ring. Med `onPick` kan dagene trykkes på, `selected` er den valgte dag.
 * `free` = de eneste dage, der kan vælges (dage med ledige tider). `until` = sidste dag, man kan bladre frem til.
 */
export function MonthCalendar({ done = [], booked = [], tint = 'sage', onPick, selected, free, until, className }: { done?: (string | Date)[]; booked?: (string | Date)[]; tint?: Tint; onPick?: (d: Date) => void; selected?: Date | null; free?: Date[]; until?: Date; className?: string }) {
  const today = startOfDay(new Date())
  const monthsAway = (d: Date) => (d.getFullYear() - today.getFullYear()) * 12 + d.getMonth() - today.getMonth()
  const [offset, setOffset] = useState(() => (selected ? monthsAway(selected) : 0))
  const freeSet = free && new Set(free.map(dayKey))
  const first = new Date(today.getFullYear(), today.getMonth() + offset, 1)
  const lead = (first.getDay() + 6) % 7
  const start = new Date(first)
  start.setDate(1 - lead)
  const weeks = Math.ceil((lead + new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()) / 7)
  const doneSet = new Set(done.map((x) => dayKey(new Date(x))))
  const bookedSet = new Set(booked.map((x) => dayKey(new Date(x))))
  const days = Array.from({ length: weeks * 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
  return (
    <div className={cls('dash-cal', onPick && 'picks', className)}>
      <div className="dc-head">
        <b>{cap(fMonth.format(first))}</b>
        <span className="row" style={{ gap: 4 }}>
          <button type="button" className="dc-nav" disabled={!!free && offset <= 0} onClick={() => setOffset(offset - 1)} aria-label="Forrige måned">
            <Icon name="chevron-left" size={18} />
          </button>
          <button type="button" className="dc-nav" disabled={!!until && offset >= monthsAway(until)} onClick={() => setOffset(offset + 1)} aria-label="Næste måned">
            <Icon name="chevron-right" size={18} />
          </button>
        </span>
      </div>
      <div className="dc-grid" role="grid">
        {WEEKDAYS.map((w) => (
          <span key={w} className="dc-wd">{w}</span>
        ))}
        {days.map((d) => {
          const k = dayKey(d)
          const c = [
            'dc-day',
            d.getMonth() !== first.getMonth() && 'out',
            k === dayKey(today) && 'today',
            doneSet.has(k) && `done tint-${tint}`,
            bookedSet.has(k) && 'booked',
            freeSet?.has(k) && 'free',
            selected && k === dayKey(selected) && 'selected',
          ]
            .filter(Boolean)
            .join(' ')
          const label = `${onPick ? dayLong(d) : `${d.getDate()}.`}${freeSet?.has(k) ? ', ledige tider' : ''}${doneSet.has(k) ? ', træning' : ''}${bookedSet.has(k) ? ', møde' : ''}`
          return onPick ? (
            <button type="button" key={k} className={c} disabled={freeSet && !freeSet.has(k)} aria-pressed={!!selected && k === dayKey(selected)} onClick={() => onPick(d)} aria-label={label}>
              {d.getDate()}
            </button>
          ) : (
            <span key={k} className={c} aria-label={label}>
              {d.getDate()}
            </span>
          )
        })}
      </div>
      {(done.length > 0 || booked.length > 0) && (
        <div className="dc-legend small muted">
          {done.length > 0 && (
            <span><i className={`tint-${tint}`} /> Træning</span>
          )}
          {booked.length > 0 && (
            <span><i className="dark" /> Møde</span>
          )}
        </div>
      )}
    </div>
  )
}

/** Punkt i tidsplanen: ikon i en hvid cirkel og to linjer tekst */
export function ScheduleItem({ icon, avatar, title, sub, tint, onClick, right }: { icon: string; /** Vises i stedet for ikonet, fx kundens billede */ avatar?: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode; tint: Tint; onClick?: () => void; right?: React.ReactNode }) {
  const inner = (
    <>
      {avatar ?? <span className="si-ico"><Icon name={icon} size={20} /></span>}
      <span className="si-text">
        <b>{title}</b>
        {sub && <span className="small">{sub}</span>}
      </span>
      {right}
    </>
  )
  return onClick ? (
    <button type="button" className={`dash-sched tint-${tint}`} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className={`dash-sched tint-${tint}`}>{inner}</div>
  )
}
