import React, { useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { clientPay, clients, kr, savePricing } from '../../data/api'
import type { PricePackage, Pricing } from '../../data/types'
import { PageHead } from '../../components/Shell'
import { Avatar, ConfirmButton, Empty, Field, NumInput, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'
import { dateLong, uid } from '../../lib/util'

const blank = (): PricePackage => ({ id: uid('p'), name: '', price: null, description: '', features: [], active: true })

export function PricingPage() {
  const db = useDb()
  const toast = useToast()
  const [f, setF] = useState<Pricing>(db.pricing)
  const [lines, setLines] = useState<Record<string, string>>(() => Object.fromEntries(db.pricing.packages.map((p) => [p.id, p.features.join('\n')])))
  const dirty = JSON.stringify(withLines(f, lines)) !== JSON.stringify(db.pricing)
  const setPkg = (id: string, patch: Partial<PricePackage>) => setF({ ...f, packages: f.packages.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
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

        {f.packages.length === 0 && <Empty icon="card">Ingen pakker endnu.</Empty>}

        {f.packages.map((p, i) => (
          <section key={p.id} className="panel stack pkg-edit">
            <div className="row-between">
              <h3>Pakke {i + 1}</h3>
              <ConfirmButton onConfirm={() => setF({ ...f, packages: f.packages.filter((x) => x.id !== p.id) })} confirmText="Slet pakken">
                Slet
              </ConfirmButton>
            </div>
            <div className="fields">
              <Field label="Navn">
                <input id={`pk-name-${i}`} value={p.name} onChange={(e) => setPkg(p.id, { name: e.target.value })} placeholder="Fx Online coaching" />
              </Field>
              <Field label={p.billing === 'once' ? 'Pris i alt' : 'Pris pr. måned'} hint="kr. inkl. moms">
                <NumInput id={`pk-price-${i}`} value={p.price} onValue={(n) => setPkg(p.id, { price: n || null })} min={0} inputMode="numeric" placeholder={p.billing === 'once' ? 'Fx 6000' : 'Fx 799'} />
              </Field>
            </div>
            <fieldset className="pay-type">
              <legend>Betaling</legend>
              <div className="seg" role="radiogroup">
                <label className={p.billing !== 'once' ? 'on' : ''}>
                  <input type="radio" name={`pk-bill-${i}`} checked={p.billing !== 'once'} onChange={() => setPkg(p.id, { billing: 'monthly' })} />
                  Hver måned
                </label>
                <label className={p.billing === 'once' ? 'on' : ''}>
                  <input type="radio" name={`pk-bill-${i}`} checked={p.billing === 'once'} onChange={() => setPkg(p.id, { billing: 'once' })} />
                  Engangsbetaling
                </label>
              </div>
              {p.billing === 'once' && (
                <Field label="Forløbets længde" hint="uger, så appen ved hvornår det udløber">
                  <NumInput id={`pk-weeks-${i}`} value={p.weeks ?? null} onValue={(n) => setPkg(p.id, { weeks: n || null })} min={1} inputMode="numeric" placeholder="Fx 8" />
                </Field>
              )}
            </fieldset>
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

      <PaymentOverview />
    </>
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
