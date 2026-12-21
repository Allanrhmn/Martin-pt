import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MuscleGroup } from '../data/types'
import { cls, initials } from '../lib/util'
import { createPortal } from 'react-dom'
import { BAR_KG, plateColor, platesPerSide } from '../lib/training'
import { Icon } from './icons'
import { site } from '../config'

// ---------- Toast ----------

const ToastCtx = createContext<(msg: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const t = useRef<number>()
  const show = useCallback((m: string) => {
    setMsg(m)
    window.clearTimeout(t.current)
    t.current = window.setTimeout(() => setMsg(null), 2600)
  }, [])
  return (
    <ToastCtx.Provider value={show}>
      {children}
      {msg && (
        <div className="toast" role="status" aria-live="polite">
          <Icon name="check" size={18} />
          {msg}
        </div>
      )}
    </ToastCtx.Provider>
  )
}

// ---------- Modal ----------

export function Modal(props: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [props.onClose])
  // På telefon kan arket trækkes ned for at lukke, som på iPhone
  const sheet = useRef<HTMLDivElement>(null)
  const drag = useRef<{ y: number; t: number } | null>(null)
  const pull = (e: React.PointerEvent) => Math.max(0, e.clientY - (drag.current?.y ?? e.clientY))
  const settle = () => {
    drag.current = null
    sheet.current?.classList.remove('dragging')
    sheet.current?.style.removeProperty('--pull')
  }
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div ref={sheet} className={cls('modal', props.wide && 'wide')} role="dialog" aria-modal="true" aria-label={props.title}>
        <div
          className="modal-head"
          onPointerDown={(e) => {
            if (!window.matchMedia('(max-width: 640px)').matches || (e.target as HTMLElement).closest('button')) return
            drag.current = { y: e.clientY, t: e.timeStamp }
            e.currentTarget.setPointerCapture(e.pointerId)
            sheet.current?.classList.add('dragging')
          }}
          onPointerMove={(e) => drag.current && sheet.current?.style.setProperty('--pull', `${pull(e)}px`)}
          onPointerUp={(e) => {
            if (!drag.current) return
            const d = pull(e)
            const flick = d > 30 && d / Math.max(1, e.timeStamp - drag.current.t) > 0.6
            settle()
            if (d > 120 || flick) props.onClose()
          }}
          onPointerCancel={settle}
        >
          <h3>{props.title}</h3>
          <button className="icon-btn sm" onClick={props.onClose} aria-label="Luk">
            <Icon name="x" size={18} />
          </button>
        </div>
        <div className="modal-body">{props.children}</div>
        {props.footer && <div className="modal-foot">{props.footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/** Knap, der skal trykkes to gange. Erstatter confirm(), som ikke virker alle steder. */
export function ConfirmButton(props: { onConfirm: () => void; children: React.ReactNode; confirmText?: string; className?: string }) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 3500)
    return () => window.clearTimeout(t)
  }, [armed])
  return (
    <button
      type="button"
      className={props.className ?? 'btn danger sm'}
      onClick={() => (armed ? (setArmed(false), props.onConfirm()) : setArmed(true))}
    >
      {armed ? props.confirmText ?? 'Tryk igen for at bekræfte' : props.children}
    </button>
  )
}

// ---------- Små byggesten ----------

export function Field(props: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cls('field', props.className)}>
      <span>
        {props.label} {props.hint && <span className="hint">{props.hint}</span>}
      </span>
      {props.children}
    </label>
  )
}

export function Avatar({ name, photo, size }: { name: string; photo?: string; size?: number }) {
  const st = size ? { width: size, height: size } : undefined
  if (photo) return <img className="avatar" src={photo} alt="" style={st} loading="lazy" decoding="async" />
  return (
    <span className="avatar" aria-hidden="true" style={st}>
      {initials(name)}
    </span>
  )
}

const GROUP_VAR: Record<MuscleGroup, string> = {
  Bryst: '--g-bryst',
  Ryg: '--g-ryg',
  Skuldre: '--g-skuldre',
  Arme: '--g-arme',
  Ben: '--g-ben',
  'Baller og hofter': '--g-baller',
  Core: '--g-core',
  Kondition: '--g-kondition',
  Udstrækning: '--g-core',
}

export function MG({ group }: { group: MuscleGroup }) {
  return (
    <span className="mg" style={{ ['--mg' as string]: `var(${GROUP_VAR[group]})` }}>
      {group}
    </span>
  )
}

export function Tabs<T extends string>(props: { tabs: { id: T; label: string; count?: number }[]; value: T; onChange: (t: T) => void }) {
  // Den hvide flade glider hen til den valgte fane
  const bar = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = bar.current
    if (!el) return
    const place = () => {
      const on = el.querySelector<HTMLElement>('[aria-selected="true"]')
      if (!on) return
      el.style.setProperty('--x', `${on.offsetLeft}px`)
      el.style.setProperty('--w', `${on.offsetWidth}px`)
    }
    place()
    const ro = new ResizeObserver(place)
    el.querySelectorAll('button').forEach((b) => ro.observe(b))
    return () => ro.disconnect()
  }, [props.value, props.tabs.length])
  return (
    <div className="tabs" role="tablist" ref={bar}>
      <span className="tabs-thumb" aria-hidden="true" />
      {props.tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={props.value === t.id} onClick={() => props.onChange(t.id)}>
          {t.label}
          {!!t.count && <span className="badge">{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export function Empty({ children, icon }: { children: React.ReactNode; icon?: string }) {
  return (
    <div className="empty">
      {icon && <Icon name={icon} size={30} />}
      {children}
    </div>
  )
}

export function YesNo({ value, onChange, name }: { value: boolean | null; onChange: (v: boolean) => void; name: string }) {
  return (
    <div className="yn" role="group" aria-label={name}>
      <button type="button" data-v="ja" aria-pressed={value === true} onClick={() => onChange(true)}>
        Ja
      </button>
      <button type="button" aria-pressed={value === false} onClick={() => onChange(false)}>
        Nej
      </button>
    </div>
  )
}

export function CopyText({ text }: { text: string }) {
  const toast = useToast()
  return (
    <span className="contact-line">
      <span style={{ userSelect: 'all', fontWeight: 600 }}>{text}</span>
      <button
        type="button"
        className="btn ghost sm"
        onClick={() => {
          navigator.clipboard?.writeText(text).then(
            () => toast('Kopieret'),
            () => toast('Markér teksten og kopiér den selv'),
          )
        }}
      >
        <Icon name="copy" size={16} />
        Kopiér
      </button>
    </span>
  )
}

/** Lille kurve til udvikling over tid */
export function Sparkline({ points, width = 96, height = 28 }: { points: number[]; width?: number; height?: number }) {
  if (points.length < 2) return null
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const xy = points.map((p, i) => [3 + (i / (points.length - 1)) * (width - 6), height - 4 - ((p - min) / span) * (height - 8)] as const)
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')
  const [lx, ly] = xy[xy.length - 1]!
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <path d={`${d} L${lx},${height} L3,${height} Z`} fill="var(--accent-soft)" stroke="none" />
      <path d={d} fill="none" stroke="var(--accent-text)" strokeWidth="2" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="3" fill="var(--accent-text)" />
    </svg>
  )
}

/** Viser skiverne på den ene side af stangen i IWF-farver */
export function PlateBar({ total }: { total: number }) {
  const plates = platesPerSide(total)
  const height = (p: number) => (p >= 10 ? 44 : p >= 5 ? 30 : 22)
  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="bar" aria-hidden="true">
        <span className="bar-sleeve" />
        <span className="bar-collar" />
        {plates.map((p, i) => (
          <span key={i} className="plate" style={{ height: height(p), background: plateColor[p] }} />
        ))}
        <span className="bar-collar" />
      </div>
      <span className="plate-legend">
        {plates.length
          ? `Pr. side: ${plates.map((p) => String(p).replace('.', ',')).join(' + ')} kg`
          : total <= BAR_KG
            ? 'Kun stangen (20 kg)'
            : ''}
      </span>
    </div>
  )
}

/**
 * Loadere fra loading.io (css-spinner, CC0). "ring" bruges i knapper og små felter,
 * "ellipsis" som roligt ventetegn under logoet, når appen starter.
 */
export function Spinner({ kind = 'ring', className = '', label }: { kind?: 'ring' | 'ellipsis'; className?: string; label?: string }) {
  return (
    <span className={`spin spin-${kind} ${className}`} role={label ? 'status' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <span className={`lds-${kind}`}>
        <span />
        <span />
        <span />
        <span />
      </span>
    </span>
  )
}

/**
 * Knap, der viser en spinner, mens noget arbejder (ldButton fra loading.io).
 * Knappen bliver lidt bredere og spinneren glider ind til højre, så teksten står stille.
 */
export function LoadButton({
  loading,
  loadingText,
  children,
  className = 'btn',
  disabled,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading: boolean; loadingText?: React.ReactNode }) {
  return (
    <button {...rest} className={`${className} ld-ext-right${loading ? ' running' : ''}`} disabled={disabled || loading} aria-busy={loading || undefined}>
      {loading && loadingText ? loadingText : children}
      <span className="ld">
        <Spinner />
      </span>
    </button>
  )
}

/** EnergizeMe-logoet. Farven følger teksten (hvid i mørkt tema, mørk i lyst). */
export function Logo({ height = 20 }: { height?: number }) {
  return <span className="logo" role="img" aria-label={site.businessName} style={{ height, width: height * 6.4 }} />
}

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <Icon name="dumbbell" size={18} />
    </span>
  )
}

/** Fremgangsring, fx pas denne uge */
export function Ring({ value, max, size = 116, children }: { value: number; max: number; size?: number; children?: React.ReactNode }) {
  const stroke = 12
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        {pct > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />}
      </svg>
      <div className="ring-txt">{children}</div>
    </div>
  )
}

/** Tre ringe i hinanden som i Apple Fitness. Ydre ring er den første. */
export function ActivityRings({ rings, size = 132 }: { rings: { value: number; max: number; color: string }[]; size?: number }) {
  const stroke = 13
  const gap = 3
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ transform: 'rotate(-90deg)', flex: 'none' }}>
      {rings.map((r, i) => {
        const radius = size / 2 - stroke / 2 - i * (stroke + gap)
        const c = 2 * Math.PI * radius
        const pct = r.max > 0 ? Math.min(1, r.value / r.max) : 0
        return (
          <g key={i}>
            <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.color} strokeOpacity={0.18} strokeWidth={stroke} />
            {pct > 0 && <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={r.color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />}
          </g>
        )
      })}
    </svg>
  )
}

/** Dagsform 1-5 som farvet mærke */
export function ReadinessChip({ score }: { score: number }) {
  const cls = score >= 3.5 ? 'ok' : score >= 2.6 ? 'warn' : 'danger'
  return (
    <span className={`pill ${cls}`} title="Dagsform ud fra søvn, energi og ømhed">
      <Icon name="heart" size={13} />
      Dagsform {String(score).replace('.', ',')}
    </span>
  )
}

// ---------- Talfelter ----------

/** Talfelt, der må stå tomt mens man skriver. Tallet gemmes først, når feltet indeholder et gyldigt tal. */
export function NumInput(props: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & { value: number | null | undefined; onValue: (n: number) => void; fallback?: number; min?: number; max?: number }) {
  const { value, onValue, fallback, min, max, ...rest } = props
  const shown = value == null ? '' : String(value).replace('.', ',')
  const [draft, setDraft] = useState<string | null>(null)
  const clamp = (n: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))
  return (
    <input
      {...rest}
      inputMode={rest.inputMode ?? 'numeric'}
      value={draft ?? shown}
      onFocus={(e) => {
        setDraft(shown)
        e.target.select()
        rest.onFocus?.(e)
      }}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '')
        setDraft(t)
        const n = Number(t.replace(',', '.'))
        if (t !== '' && Number.isFinite(n)) onValue(clamp(n))
      }}
      onBlur={(e) => {
        // Tomt felt: behold den sidste gyldige værdi
        if (value == null && fallback != null) onValue(fallback)
        setDraft(null)
        rest.onBlur?.(e)
      }}
    />
  )
}

/** "45 sek.", "1 min.", "1 min. 30 sek." */
export const fmtRest = (sec: number) => {
  if (!sec) return '–'
  if (sec < 60) return `${sec} sek.`
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return s ? `${m} min. ${s} sek.` : `${m} min.`
}

/** Tidsfelt med valg mellem sekunder og minutter. Forstår fx "90", "1,5", "1:30", "1 min", "2m", "90 sek". */
export function DurationInput({ id, value, onValue, max = 900, smart = false, label = 'Pause' }: { id?: string; value: number; onValue: (sec: number) => void; max?: number; smart?: boolean; label?: string }) {
  const [unit, setUnit] = useState<'sek' | 'min'>(value >= 60 && value % 15 === 0 ? 'min' : 'sek')
  const [draft, setDraft] = useState<string | null>(null)
  const shown = unit === 'min' ? String(Math.round((value / 60) * 100) / 100).replace('.', ',') : String(value)
  const parse = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(',', '.')
    if (!t) return null
    const mmss = t.match(/^(\d+):(\d{1,2})$/)
    if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
    const both = t.match(/^(\d+(?:\.\d+)?)\s*m\D*\s*(\d+)\s*s?\D*$/)
    if (both) return Math.round(Number(both[1]) * 60 + Number(both[2]))
    const one = t.match(/^(\d+(?:\.\d+)?)\s*(m|s)?/)
    if (!one) return null
    const n = Number(one[1])
    let u = one[2] === 'm' ? 'min' : one[2] === 's' ? 'sek' : unit
    // En pause på over 10 minutter giver ikke mening, så "45" betyder sekunder
    if (smart && !one[2] && u === 'min' && n > 10) u = 'sek'
    return Math.round(u === 'min' ? n * 60 : n)
  }
  return (
    <span className="rest-input">
      <input
        id={id}
        className="mono"
        value={draft ?? shown}
        placeholder={unit === 'min' ? 'fx 1,5' : 'fx 90'}
        title="Skriv fx 90, 1:30 eller 1 min"
        aria-label={`${label} i ${unit === 'min' ? 'minutter' : 'sekunder'}`}
        onFocus={(e) => {
          setDraft(shown)
          e.target.select()
        }}
        onChange={(e) => {
          setDraft(e.target.value)
          const s = parse(e.target.value)
          if (s != null) onValue(Math.min(max, s))
        }}
        onBlur={() => {
          const s = parse(draft ?? '')
          const t = (draft ?? '').toLowerCase()
          if (/\d\s*m/.test(t) || t.includes(':') || (s != null && s >= 60 && s % 15 === 0)) setUnit('min')
          else if (/\d\s*s/.test(t) || (s != null && s < 60)) setUnit('sek')
          setDraft(null)
        }}
      />
      <span className="unit-toggle" role="group" aria-label="Enhed">
        {(['sek', 'min'] as const).map((u) => (
          <button key={u} type="button" aria-pressed={unit === u} onClick={() => setUnit(u)}>
            {u}
          </button>
        ))}
      </span>
    </span>
  )
}

export const RestInput = (p: { id?: string; value: number; onValue: (sec: number) => void }) => <DurationInput {...p} smart />
