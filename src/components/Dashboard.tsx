// Byggeklodser til forsiderne i appen: store tal-kort, fremskridtskort, månedskalender og en tidsplan.
import React, { useState } from 'react'
import { Icon } from './icons'
import { cap, startOfDay } from '../lib/util'

export type Tint = 'sage' | 'butter' | 'lilac' | 'blush' | 'sand'

/** Rund knap med en pil på skrå, som på kortene */
export function GoArrow() {
  return (
    <span className="go-arrow" aria-hidden="true">
      <Icon name="arrow-right" size={18} />
    </span>
  )
}

export function StatTile({ label, value, of, sub, tint, onClick }: { label: string; value: React.ReactNode; of?: React.ReactNode; sub?: string; tint: Tint; onClick?: () => void }) {
  const body = (
    <>
      <span className="dt-label">{label}</span>
      <span className="dt-value">
        {value}
        {of != null && <small>/{of}</small>}
      </span>
      {sub && <span className="dt-sub">{sub}</span>}
      {onClick && <GoArrow />}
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

export function ProgressCard({ kicker, title, meta, value, max, tint, onClick }: { kicker?: string; title: string; meta?: string; value?: number; max?: number; tint: Tint; onClick?: () => void }) {
  const pct = max ? Math.max(0, Math.min(100, ((value ?? 0) / max) * 100)) : null
  return (
    <button type="button" className={`dash-progress tint-${tint}`} onClick={onClick} disabled={!onClick}>
      <span className="dp-top">
        {kicker && <span className="dp-kicker">{kicker}</span>}
        {onClick && <GoArrow />}
      </span>
      {meta && <span className="dp-meta">{meta}</span>}
      <span className="dp-title">{title}</span>
      {pct != null && (
        <span className="dp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
          <i style={{ width: `${pct}%` }} />
        </span>
      )}
    </button>
  )
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const fMonth = new Intl.DateTimeFormat('da-DK', { month: 'long', year: 'numeric' })
const WEEKDAYS = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn']

/**
 * Månedskalender. `done` = dage med gennemført træning (farvet), `booked` = dage med møde (mørk).
 * Dagen i dag har en stiplet ring.
 */
export function MonthCalendar({ done = [], booked = [], tint = 'sage', onPick }: { done?: (string | Date)[]; booked?: (string | Date)[]; tint?: Tint; onPick?: (d: Date) => void }) {
  const [offset, setOffset] = useState(0)
  const today = startOfDay(new Date())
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
    <div className="dash-cal">
      <div className="dc-head">
        <b>{cap(fMonth.format(first))}</b>
        <span className="row" style={{ gap: 4 }}>
          <button type="button" className="dc-nav" onClick={() => setOffset(offset - 1)} aria-label="Forrige måned">
            <Icon name="chevron-left" size={18} />
          </button>
          <button type="button" className="dc-nav" onClick={() => setOffset(offset + 1)} aria-label="Næste måned">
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
          ]
            .filter(Boolean)
            .join(' ')
          const label = `${d.getDate()}.${doneSet.has(k) ? ', træning' : ''}${bookedSet.has(k) ? ', møde' : ''}`
          return onPick ? (
            <button type="button" key={k} className={c} onClick={() => onPick(d)} aria-label={label}>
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
export function ScheduleItem({ icon, title, sub, tint, onClick, right }: { icon: string; title: React.ReactNode; sub?: React.ReactNode; tint: Tint; onClick?: () => void; right?: React.ReactNode }) {
  const inner = (
    <>
      <span className="si-ico"><Icon name={icon} size={20} /></span>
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
