import React, { useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { clientPay, clients, extraPrice, kr, meetingPricing, priceFor, savePricing } from '../../data/api'
import type { MeetingPricing, PricePackage, Pricing } from '../../data/types'
import { PageHead } from '../../components/Shell'
import { Avatar, ConfirmButton, Empty, Field, NumInput, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { cap, dateLong, dayLong, duration, time, uid } from '../../lib/util'

const blank = (): PricePackage => ({ id: uid('p'), name: '', price: null, description: '', features: [], active: true })

export function PricingPage() {
  const db = useDb()
  const toast = useToast()
  const [f, setF] = useState<Pricing>(() => ({ ...db.pricing, meetings: meetingPricing(db) }))
  const [lines, setLines] = useState<Record<string, string>>(() => Object.fromEntries(db.pricing.packages.map((p) => [p.id, p.features.join('\n')])))
  const dirty = JSON.stringify(withLines(f, lines)) !== JSON.stringify(db.pricing)
  const setPkg = (id: string, patch: Partial<PricePackage>) => setF({ ...f, packages: f.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  const meet = f.meetings!
  const setMeet = (patch: Partial<MeetingPricing>) => setF({ ...f, meetings: { ...meet, ...patch } })
  const mins = db.settings.slotMinutes
  const ready = f.packages.some((p) => p.active && p.name.trim() && p.price)

  function withLines(p: Pricing, l: Record<string, string>): Pricing {
    return {
      ...p,
      packages: p.packages.map((x) => ({
        ...x,
        name: x.name.trim(),
        description: x.description.trim(),
        features: (l[x.id] ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
      })),
    }
  }

  return (
    <>
      <PageHead title="Priser" />
      <form
        className="stack-lg"
        onSubmit={(e) => {
          e.preventDefault()
          savePricing(withLines(f, lines))
          toast('Priserne er gemt')
        }}
      >
        <section className="panel stack">
          <label className="check">
            <input id="pr-show" type="checkbox" checked={f.showOnSite} onChange={(e) => setF({ ...f, showOnSite: e.target.checked })} />
            <span>
              <b>Vis priser på siden</b>
              <span className="small muted" style={{ display: 'block' }}>Pakkerne står under “Hvad tilbyder jeg”.</span>
            </span>
          </label>
          <label className="check">
            <input id="pr-pay" type="checkbox" checked={f.paymentsEnabled} onChange={(e) => setF({ ...f, paymentsEnabled: e.target.checked })} />
            <span>
              <b>Kunder kan betale i appen</b>
              <span className="small muted" style={{ display: 'block' }}>Slå først til, når Stripe er sat op. Kunden får menupunktet “Betaling”.</span>
            </span>
          </label>
        </section>

        <section className="panel stack">
          <h3>Ekstra møder</h3>
          <div className="fields">
            <Field label="Møder med i forløbet" hint="pr. måned">
              <NumInput id="pr-meet-free" min={0} max={31} fallback={1} value={meet.includedPerMonth} onValue={(n) => setMeet({ includedPerMonth: Math.round(n) })} />
            </Field>
            <Field label="Timepris for ekstra møder" hint="kr. inkl. moms">
              <NumInput id="pr-meet-rate" min={0} inputMode="numeric" value={meet.hourRate} onValue={(n) => setMeet({ hourRate: n || null })} placeholder="Fx 300" />
            </Field>
          </div>
          <p className="small muted">
            {meet.hourRate
              ? `Dine tider varer ${duration(mins)}, så et ekstra møde koster ${kr(priceFor(meet.hourRate, mins))} Længden retter du i kalenderen. Opstartsmødet tæller ikke med.`
              : 'Uden timepris er ekstra møder gratis.'}
          </p>
        </section>

        {f.packages.length === 0 && <Empty icon="card">Ingen pakker endnu.</Empty>}

        {f.packages.map((p, i) => (
          <section key={p.id} className="panel stack pkg-edit">
            <div className="row-between">
              <h3>Pakke {i + 1}</h3>
              <div className="pkg-tools">
              <div className="seg" role="radiogroup" aria-label="Betaling">
                <label className={p.billing !== 'once' ? 'on' : ''}>
                  <input type="radio" name={`pk-bill-${i}`} checked={p.billing !== 'once'} onChange={() => setPkg(p.id, { billing: 'monthly' })} />
                  Hver måned
                </label>
                <label className={p.billing === 'once' ? 'on' : ''}>
                  <input type="radio" name={`pk-bill-${i}`} checked={p.billing === 'once'} onChange={() => setPkg(p.id, { billing: 'once' })} />
                  Engangsbetaling
                </label>
              </div>
              <ConfirmButton onConfirm={() => setF({ ...f, packages: f.packages.filter((x) => x.id !== p.id) })} confirmText="Slet pakken">
                Slet
              </ConfirmButton>
              </div>
            </div>
            <div className="fields">
              <Field label="Navn">
                <input id={`pk-name-${i}`} value={p.name} onChange={(e) => setPkg(p.id, { name: e.target.value })} placeholder="Fx Online coaching" />
              </Field>
              <Field label={p.billing === 'once' ? 'Pris i alt' : 'Pris pr. måned'} hint="kr. inkl. moms">
                <NumInput id={`pk-price-${i}`} value={p.price} onValue={(n) => setPkg(p.id, { price: n || null })} min={0} inputMode="numeric" placeholder={p.billing === 'once' ? 'Fx 6000' : 'Fx 799'} />
              </Field>
            </div>
            {p.billing === 'once' && (
              <Field label="Forløbets længde" hint="uger, så appen ved hvornår det udløber">
                <NumInput id={`pk-weeks-${i}`} value={p.weeks ?? null} onValue={(n) => setPkg(p.id, { weeks: n || null })} min={1} inputMode="numeric" placeholder="Fx 8" />
              </Field>
            )}
            <Field label="Kort beskrivelse">
              <input id={`pk-desc-${i}`} value={p.description} onChange={(e) => setPkg(p.id, { description: e.target.value })} placeholder="Fx Program, kost og opfølgning i appen" />
            </Field>
            <Field label="Det får kunden" hint="ét punkt pr. linje">
              <textarea id={`pk-feat-${i}`} rows={4} value={lines[p.id] ?? ''} onChange={(e) => setLines({ ...lines, [p.id]: e.target.value })} placeholder={'Træningsprogram\nKostvejledning\nSvar på beskeder inden for et døgn'} />
            </Field>
            <label className="check">
              <input id={`pk-active-${i}`} type="checkbox" checked={p.active} onChange={(e) => setPkg(p.id, { active: e.target.checked })} />
              <span>Kan købes</span>
            </label>
          </section>
        ))}

        <div className="row">
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              const n = blank()
              setF({ ...f, packages: [...f.packages, n] })
              setLines({ ...lines, [n.id]: '' })
            }}
          >
            <Icon name="plus" size={18} />
            Tilføj pakke
          </button>
          <button className="btn" disabled={!dirty}>
            Gem priser
          </button>
        </div>
        {(f.showOnSite || f.paymentsEnabled) && !ready && <p className="notice warn">Mindst én pakke skal have navn og pris, før den bliver vist.</p>}
      </form>

      <ExtraMeetings />
      <PaymentOverview />
    </>
  )
}

/** Ekstra møder pr. måned, så træneren kan se, hvad der skal opkræves */
function ExtraMeetings() {
  const db = useDb()
  const { nav } = useRouter()
  const list = db.bookings
    .map((b) => ({ b, price: extraPrice(db, b) }))
    .filter((x) => x.price > 0)
    .sort((x, y) => y.b.start.localeCompare(x.b.start))
  if (!list.length) return null
  const months = new Map<string, typeof list>()
  for (const x of list) {
    const k = cap(new Date(x.b.start).toLocaleDateString('da-DK', { month: 'long', year: 'numeric' }))
    months.set(k, [...(months.get(k) ?? []), x])
  }
  return (
    <section className="panel tight" style={{ marginTop: 28 }}>
      <div className="panel-head">
        <h3>Ekstra møder til opkrævning</h3>
      </div>
      <ul className="list">
        {[...months.entries()].map(([k, xs]) => (
          <li key={k} className="stack" style={{ gap: 8 }}>
            <div className="row-between">
              <b>{k}</b>
              <b>{kr(xs.reduce((sum, x) => sum + x.price, 0))}</b>
            </div>
            {xs.map(({ b, price }) => (
              <div key={b.id} className="row-between small">
                <span>
                  <button className="linkbtn" onClick={() => nav(`admin/kunder/${b.clientId}/moder`)}>{db.profiles.find((p) => p.id === b.clientId)?.name ?? 'Kunde'}</button>, {b.kind.toLowerCase()} {dayLong(b.start).toLowerCase()} kl. {time(b.start)}
                </span>
                <span>{kr(price)}</span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Hvem har betalt */
function PaymentOverview() {
  const db = useDb()
  const { nav } = useRouter()
  const list = clients(db)
  if (!db.pricing.paymentsEnabled && db.subscriptions.length === 0) return null
  return (
    <section className="panel tight" style={{ marginTop: 28 }}>
      <div className="panel-head">
        <h3>Betalinger</h3>
      </div>
      {list.length === 0 ? (
        <Empty>Ingen kunder endnu.</Empty>
      ) : (
        <ul className="list">
          {list.map((c) => {
            const { sub: s, intake, state: st } = clientPay(db, c.id)
            return (
              <li key={c.id} className="hover">
                <button className="rowlink" onClick={() => nav(`admin/kunder/${c.id}`)}>
                  <Avatar name={c.name} photo={c.photo} size={40} />
                  <span className="grow" style={{ minWidth: 0 }}>
                    <b style={{ display: 'block' }}>{c.name}</b>
                    <span className="small muted">
                      {s?.packageName
                        ? `${s.packageName}${s.amount ? `, ${kr(s.amount / 100)}` : ''}`
                        : (db.pricing.packages.find((p) => p.id === intake?.packageId)?.name ?? 'Ingen pakke')}
                      {intake?.manualPaidUntil && `, betalt til ${dateLong(intake.manualPaidUntil)} (registreret af dig)`}
                      {s?.currentPeriodEnd && st.tone === 'ok' && `, ${s.mode === 'subscription' && !s.cancelAtPeriodEnd ? 'fornyes' : 'betalt til'} ${dateLong(s.currentPeriodEnd)}`}
                    </span>
                  </span>
                  <span className={`pill ${st.tone}`}>{st.label}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
