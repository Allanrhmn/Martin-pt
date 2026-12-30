import React, { useEffect, useState } from 'react'
import { useRouter } from '../../router'
import { site } from '../../config'

const UPDATED = '25. oktober 2026'

function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="legal wrap">
      <h1>{title}</h1>
      <p className="small muted">Opdateret {UPDATED}</p>
      {children}
    </section>
  )
}

export function Privacy() {
  const { nav } = useRouter()
  return (
    <LegalPage title="Privatlivspolitik">
      <h2>Dataansvarlig</h2>
      <p>
        {site.trainerName} ({site.businessName}), {site.city}
        {site.cvr ? `, CVR ${site.cvr}` : ''}. Kontakt: <a href={`mailto:${site.email}`}>{site.email}</a>{site.phone ? `, tlf. ${site.phone}` : ''}.
      </p>

      <h2>Hvad vi gemmer</h2>
      <ul>
        <li>Navn, e-mail og telefonnummer.</li>
        <li>Et profilbillede, hvis du eller {site.trainerName} tilføjer et. Du kan altid fjerne det igen.</li>
        <li>Dine svar fra tilmeldingen: mål, træningsvaner og erfaring.</li>
        <li>Oplysninger om skader og smerter, hvis du selv skriver dem. Det er helbredsoplysninger.</li>
        <li>Dit program, din træningslog, dagsform, kostvejledning, mål, bookinger, beskeder og noter fra træneren.</li>
      </ul>

      <h2>Hvorfor og med hvilken ret</h2>
      <ul>
        <li>For at kunne give dig personlig træning, som du har tilmeldt dig (GDPR artikel 6, stk. 1, litra b).</li>
        <li>Helbredsoplysninger behandles kun med dit udtrykkelige samtykke (artikel 9, stk. 2, litra a). Du kan trække samtykket tilbage når som helst ved at skrive til os.</li>
      </ul>

      <h2>Hvem der ser dine data</h2>
      <p>Kun du og {site.trainerName}. Vi sælger eller deler ikke dine oplysninger. Vi bruger disse tjenester:</p>
      <ul>
        <li>Supabase: database og login. Data ligger på servere i EU (Irland).</li>
        <li>Stripe: betaling. Stripe behandler dine kortoplysninger, og vi gemmer kun, hvilken pakke du har, og om den er betalt.</li>
        <li>Vercel: drift af hjemmesiden. Eventuel overførsel til USA sker på grundlag af EU-Kommissionens standardkontraktbestemmelser eller EU-US Data Privacy Framework.</li>
      </ul>

      <h2>Hvor længe</h2>
      <p>Så længe du er kunde. Når forløbet er slut, sletter vi dine oplysninger senest 12 måneder efter din sidste aktivitet. Du kan selv slette din profil med det samme. Kvitteringer for betalinger gemmes i 5 år, fordi bogføringsloven kræver det.</p>

      <h2>Dine rettigheder</h2>
      <p>
        Du har ret til indsigt, rettelse, sletning, begrænsning, dataportabilitet og til at gøre indsigelse. Når du er logget ind, kan du selv downloade dine data og slette din profil under “Kontakt”. Du kan også skrive til{' '}
        <a href={`mailto:${site.email}`}>{site.email}</a>.
      </p>
      <p>
        Du kan klage til Datatilsynet på <a href="https://www.datatilsynet.dk" target="_blank" rel="noreferrer">datatilsynet.dk</a>.
      </p>

      <h2>Cookies</h2>
      <p>
        Vi bruger kun det, der er nødvendigt for at siden virker. Læs mere under{' '}
        <button className="linkbtn" onClick={() => nav('cookies')}>cookies</button>.
      </p>
    </LegalPage>
  )
}

export function Cookies() {
  return (
    <LegalPage title="Cookies">
      <p>Nødvendige cookies bruges altid, så login og indstillinger virker. Statistik- og marketingcookies bruges kun, hvis du har sagt ja. I dag bruger siden ingen af dem.</p>
      <p>
        <button className="btn ghost sm" onClick={openCookieSettings}>Skift dit cookie-valg</button>
      </p>
      <div className="legal-table">
        <div><b>Navn</b><b>Formål</b><b>Udløb</b></div>
        <div><span>sb-…-auth-token</span><span>Holder dig logget ind (Supabase)</span><span>Til du logger ud</span></div>
        <div><span>martinpt.theme</span><span>Husker lyst eller mørkt tema</span><span>Gemmes i browseren</span></div>
        <div><span>martinpt.cookies</span><span>Husker dit cookie-valg</span><span>12 måneder</span></div>
      </div>
      <p>Skrifttyperne hentes fra vores egen server, så din IP-adresse ikke sendes til Google. Du kan slette det gemte i din browsers indstillinger. Så bliver du logget ud.</p>
    </LegalPage>
  )
}

export function Terms() {
  const { nav } = useRouter()
  return (
    <LegalPage title="Handelsbetingelser">
      <h2>Parter</h2>
      <p>
        Aftalen indgås mellem dig og {site.trainerName} ({site.businessName}), {site.city}
        {site.cvr ? `, CVR ${site.cvr}` : ''}. Kontakt: <a href={`mailto:${site.email}`}>{site.email}</a>{site.phone ? `, tlf. ${site.phone}` : ''}.
      </p>

      <h2>Ydelsen</h2>
      <p>Personlig træning med træningsprogram, opfølgning, kostvejledning og adgang til appen. Indholdet og antallet af træninger aftales ved opstartsmødet.</p>

      <h2>Pris og betaling</h2>
      <p>Priserne står på siden og er inklusive moms, hvis {site.businessName} er momsregistreret. Du betaler forud for hver måned.</p>
      <ul>
        <li>Med abonnement trækkes beløbet automatisk fra dit kort hver måned, indtil du opsiger.</li>
        <li>Du kan også betale én måned ad gangen med kort eller MobilePay. Så fortsætter betalingen ikke af sig selv.</li>
        <li>Betalingen håndteres af Stripe. Vi ser og gemmer ikke dine kortoplysninger.</li>
      </ul>

      <h2>Booking og afbud</h2>
      <ul>
        <li>Du booker og aflyser tider i appen.</li>
        <li>Møder ud over dem, der er med i dit forløb, koster ekstra. Du ser prisen, før du booker.</li>
        <li>Afbud skal ske senest 24 timer før. Senere afbud eller udeblivelse tæller som en gennemført træning.</li>
        <li>Aflyser {site.trainerName}, får du en ny tid eller pengene tilbage for træningen.</li>
      </ul>

      <h2>Fortrydelsesret og refusion</h2>
      <p>
        Du har 14 dages fortrydelsesret. Læs mere under{' '}
        <button className="linkbtn" onClick={() => nav('refusion')}>fortrydelse og refusion</button>.
      </p>

      <h2>Helbred og ansvar</h2>
      <ul>
        <li>Du skal oplyse om skader, sygdom og graviditet, der kan have betydning for træningen.</li>
        <li>Er du i tvivl om, hvorvidt du kan træne, skal du spørge din læge først.</li>
        <li>Du træner på eget ansvar. {site.businessName} er ikke ansvarlig for skader, medmindre de skyldes fejl eller forsømmelse fra trænerens side.</li>
        <li>Kostvejledning er generel vejledning og ikke behandling af sygdom.</li>
      </ul>

      <h2>Opsigelse</h2>
      <p>Du kan opsige dit abonnement når som helst under “Betaling” i appen. Det stopper ved udgangen af den måned, du har betalt for. {site.trainerName} kan opsige aftalen med 14 dages varsel og betaler i så fald forudbetalte, ubrugte træninger tilbage.</p>

      <h2>Persondata</h2>
      <p>
        Se <button className="linkbtn" onClick={() => nav('privatliv')}>privatlivspolitikken</button>.
      </p>

      <h2>Klage</h2>
      <p>
        Skriv først til <a href={`mailto:${site.email}`}>{site.email}</a>, så finder vi en løsning. Kan vi ikke blive enige, kan du klage til Nævnenes Hus på{' '}
        <a href="https://www.naevneneshus.dk" target="_blank" rel="noreferrer">naevneneshus.dk</a>. Dansk ret gælder.
      </p>
    </LegalPage>
  )
}

export function Refund() {
  return (
    <LegalPage title="Fortrydelse og refusion">
      <h2>14 dages fortrydelsesret</h2>
      <p>Når du køber et forløb online, har du 14 dages fortrydelsesret fra den dag, aftalen er indgået. Det følger af forbrugeraftaleloven.</p>

      <h2>Hvis du starter inden for de 14 dage</h2>
      <p>Beder du om at starte forløbet, før fristen er gået, og fortryder du bagefter, betaler du kun for den del af forløbet, du har fået. Resten får du tilbage.</p>

      <h2>Sådan fortryder du</h2>
      <p>
        Skriv til <a href={`mailto:${site.email}`}>{site.email}</a> inden fristen, og skriv, at du fortryder. Du kan også bruge standardfortrydelsesformularen fra forbrugeraftaleloven, men det er ikke et krav.
      </p>

      <h2>Tilbagebetaling</h2>
      <p>Vi betaler tilbage senest 14 dage efter, at vi har fået besked, og med samme betalingsmiddel, som du brugte.</p>

      <h2>Efter de 14 dage</h2>
      <ul>
        <li>Opsiger du dit abonnement, stopper det ved udgangen af den betalte måned. Den igangværende måned refunderes ikke.</li>
        <li>Kan du ikke træne på grund af sygdom eller skade, kan forløbet sættes på pause.</li>
        <li>Brugte træninger og afbud under 24 timer refunderes ikke.</li>
      </ul>
    </LegalPage>
  )
}

const KEY = 'martinpt.cookies'
export type Consent = { necessary: true; statistics: boolean; marketing: boolean; date: string; version: 1 }

export function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY)
    const c = raw ? (JSON.parse(raw) as Consent) : null
    // Valget gælder i 12 måneder, derefter spørger vi igen
    return c && c.version === 1 && Date.now() - new Date(c.date).getTime() < 365 * 86400000 ? c : null
  } catch {
    return null
  }
}

function saveConsent(statistics: boolean, marketing: boolean) {
  const c: Consent = { necessary: true, statistics, marketing, date: new Date().toISOString(), version: 1 }
  try {
    localStorage.setItem(KEY, JSON.stringify(c))
  } catch {
    /* privat vindue */
  }
  window.dispatchEvent(new CustomEvent('cookie-consent', { detail: c }))
}

/** Åbner cookie-indstillingerne igen, fx fra linket i bunden af siden */
export const openCookieSettings = () => window.dispatchEvent(new Event('cookie-settings'))

/**
 * Cookie-samtykke. Nødvendige cookies er altid slået til. Statistik og marketing
 * bruges ikke i dag, men valget gemmes, så det er klar, hvis det kommer senere.
 */
export function CookieNotice() {
  const { nav } = useRouter()
  const [show, setShow] = useState(() => !readConsent())
  const [settings, setSettings] = useState(false)
  const [stats, setStats] = useState(() => readConsent()?.statistics ?? false)
  const [mkt, setMkt] = useState(() => readConsent()?.marketing ?? false)
  useEffect(() => {
    const open = () => {
      setShow(true)
      setSettings(true)
    }
    window.addEventListener('cookie-settings', open)
    return () => window.removeEventListener('cookie-settings', open)
  }, [])
  if (!show) return null
  const done = (s: boolean, m: boolean) => {
    saveConsent(s, m)
    setStats(s)
    setMkt(m)
    setShow(false)
    setSettings(false)
  }
  return (
    <div className={`cookie-note ${settings ? 'open' : ''}`} role="dialog" aria-label="Cookies" aria-modal="false">
      <div className="stack" style={{ gap: 6 }}>
        <b>Cookies</b>
        <span className="small">
          Vi bruger nødvendige cookies, så login virker. Andre cookies bruges kun, hvis du siger ja.{' '}
          <button className="linkbtn" onClick={() => nav('cookies')}>Læs mere</button>
        </span>
      </div>
      {settings && (
        <div className="cookie-cats">
          <label className="cookie-cat">
            <span><b>Nødvendige</b><span className="small muted">Login og indstillinger</span></span>
            <input type="checkbox" checked disabled />
          </label>
          <label className="cookie-cat">
            <span><b>Statistik</b><span className="small muted">Hvordan siden bliver brugt</span></span>
            <input type="checkbox" checked={stats} onChange={(e) => setStats(e.target.checked)} />
          </label>
          <label className="cookie-cat">
            <span><b>Marketing</b><span className="small muted">Annoncer og opfølgning</span></span>
            <input type="checkbox" checked={mkt} onChange={(e) => setMkt(e.target.checked)} />
          </label>
        </div>
      )}
      <div className="cookie-btns">
        {settings ? (
          <button className="btn ghost sm" onClick={() => done(stats, mkt)}>Gem valg</button>
        ) : (
          <button className="btn ghost sm" onClick={() => setSettings(true)}>Indstillinger</button>
        )}
        {/* Afvis og accepter vises lige tydeligt, som Datatilsynet kræver */}
        <button className="btn sm" onClick={() => done(false, false)}>Kun nødvendige</button>
        <button className="btn sm" onClick={() => done(true, true)}>Accepter alle</button>
      </div>
    </div>
  )
}
