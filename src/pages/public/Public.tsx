import { OFFERS } from "../../data/offers";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "../../router";
import {
  EXPERIENCE_OPTIONS,
  GOAL_OPTIONS,
  INJURY_AREAS,
  PLACE_OPTIONS,
  SESSION_OPTIONS,
  site,
} from "../../config";
import {
  createTrainer,
  hasTrainer,
  kr,
  login,
  sendPasswordReset,
  signup,
} from "../../data/api";
import { useDb } from "../../data/store";
import type { Experience } from "../../data/types";
import { Avatar, Logo, CopyText, Field, YesNo } from "../../components/ui";
import { bg, img, photos } from "../../lib/images";
import { Icon } from "../../components/icons";
import { Credits } from "../../components/Credits";
import { QuoteCarousel } from "../../components/QuoteCarousel";
import { Intro, TiltCard } from "../../components/Motion";
import { TrustBox } from "../../components/TrustBox";
import { ThemeButton } from "../../components/ThemePicker";
import {
  CookieNotice,
  Cookies,
  Privacy,
  Refund,
  Terms,
  openCookieSettings,
} from "./Legal";
import { SlotPicker, plusDays } from "../../components/shared";
import { dayLong, duration, time } from "../../lib/util";

export function PublicSite() {
  const { parts, nav } = useRouter();
  const page = parts[0] ?? "";
  const [menu, setMenu] = useState(false);
  const [top, setTop] = useState(true);
  useEffect(() => {
    const on = () => setTop(window.scrollY < 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const overHero = page === "" && top && !menu;
  const go = (p: string) => {
    setMenu(false);
    nav(p);
  };
  const links: [string, string][] = [
    ["", "Start"],
    ["om", "Om mig"],
    ["tilbud", "Hvad tilbyder jeg"],
    ["tilmeld", "Tilmeld og book"],
  ];
  return (
    <>
      {page === "" && <Intro />}
      <header className={`pub-header${overHero ? " over-hero" : ""}`}>
        <div className="wrap">
          <button className="brand" onClick={() => nav("")}>
            <Logo />
          </button>
          <nav className="pub-nav" aria-label="Hovedmenu">
            {links.map(([p, label]) => (
              <button
                key={p}
                className="navlink"
                aria-current={page === p ? "page" : undefined}
                onClick={() => nav(p)}
              >
                {label}
              </button>
            ))}
            <ThemeButton className="icon-btn sm" />
            <button className="btn ghost sm" onClick={() => nav("login")}>
              Log ind
            </button>
          </nav>
          <div className="pub-mobile">
            <ThemeButton />
            <button className="btn ghost sm" onClick={() => go("login")}>
              Log ind
            </button>
            <button
              className="icon-btn"
              aria-label={menu ? "Luk menu" : "Åbn menu"}
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              <Icon name={menu ? "x" : "menu"} />
            </button>
          </div>
        </div>
        {menu && (
          <nav className="pub-drawer wrap" aria-label="Menu">
            {links.map(([p, label]) => (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => go(p)}
              >
                {label}
                <Icon name="arrow-right" size={18} />
              </button>
            ))}
          </nav>
        )}
      </header>
      <main style={{ flex: 1 }} className={page === "" ? "home-main" : undefined}>
        {![
          "om",
          "tilbud",
          "tilmeld",
          "login",
          "privatliv",
          "cookies",
          "betingelser",
          "refusion",
        ].includes(page) && <Home />}
        {page === "om" && <About />}
        {page === "tilbud" && <Offers />}
        {page === "privatliv" && <Privacy />}
        {page === "cookies" && <Cookies />}
        {page === "betingelser" && <Terms />}
        {page === "refusion" && <Refund />}
        {page === "tilmeld" && <Signup />}
        {page === "login" && <Login />}
      </main>
      <footer className="pub-footer">
        <div className="wrap foot-grid">
          <div className="stack" style={{ gap: 6 }}>
            <button className="brand" onClick={() => nav("")}>
              <Logo />
            </button>
            <span>
              {site.trainerName} · Personlig træner · {site.city}
            </span>
            {site.cvr && <span>CVR {site.cvr}</span>}
            {site.address && <span>{site.address}</span>}
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <a href={`mailto:${site.email}`}>{site.email}</a>
            {site.phone && <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>}
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <button className="linkbtn" onClick={() => nav("betingelser")}>
              Handelsbetingelser
            </button>
            <button className="linkbtn" onClick={() => nav("refusion")}>
              Fortrydelse og refusion
            </button>
            <button className="linkbtn" onClick={() => nav("privatliv")}>
              Privatlivspolitik
            </button>
            <button className="linkbtn" onClick={() => nav("cookies")}>
              Cookiepolitik
            </button>
            <button className="linkbtn" onClick={openCookieSettings}>
              Cookie-indstillinger
            </button>
          </div>
        </div>
        <div className="wrap">
          <Credits />
        </div>
      </footer>
      <CookieNotice />
      <Reveal page={page} />
    </>
  );
}

/** Sætter klassen "in" på .reveal-elementer, når de kommer ind på skærmen */
function Reveal({ page }: { page: string }) {
  useEffect(() => {
    const els = document.querySelectorAll(".reveal:not(.in)");
    if (!("IntersectionObserver" in window))
      return els.forEach((e) => e.classList.add("in"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [page]);
  return null;
}

function Home() {
  const { nav } = useRouter();
  const db = useDb();
  const t = db.trainer;
  const heroRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = heroRef.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, el.offsetHeight);
        el.style.setProperty("--p", String(y / el.offsetHeight));
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => (window.removeEventListener("scroll", on), cancelAnimationFrame(raf));
  }, []);
  return (
    <>
      <section className="hero photo home-hero" ref={heroRef}>
        <div className="photo-bg" style={bg(photos.hero)} aria-hidden="true" />
        <div className="wrap hero-copy">
          <h1>
            <span className="line">
              <span>{site.heroTitle}</span>
            </span>{" "}
            <span className="line">
              <em>{site.heroAccent}</em>
            </span>
          </h1>
          <p className="lead">{site.heroText}</p>
          <div className="row">
            <button className="btn lg" onClick={() => nav("tilmeld")}>
              Kom i gang
              <Icon name="arrow-right" size={20} />
            </button>
            <button className="btn ghost lg" onClick={() => nav("tilbud")}>
              Se hvad jeg tilbyder
            </button>
          </div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((k) => (
            <span key={k}>
              {["Styrketræning", "Muskelopbygning", "Kondition", "Kostplan", "Opfølgning", "Odense"].map((w) => (
                <React.Fragment key={w}>
                  {w}
                  <i />
                </React.Fragment>
              ))}
            </span>
          ))}
        </div>
      </div>

      <section className="section">
        <div className="wrap">
          <h2 className="reveal">Træning til dit mål</h2>
          <div className="offer-stack">
            {OFFERS.map((o, i) => (
              <button
                key={o.id}
                className="offer-teaser stacked"
                style={{ "--i": i } as React.CSSProperties}
                onClick={() => nav("tilbud")}
              >
                <span className="ot-img" style={bg(img(o.photo))} aria-hidden="true" />
                <span className="ot-no">{String(i + 1).padStart(2, "0")}</span>
                <span className="ot-text">
                  <b>{o.title}</b>
                </span>
                <Icon name="arrow-right" size={20} />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="spot">
        <div className="spot-word" aria-hidden="true">
          {site.trainerName}
        </div>
        <div className="wrap spot-grid">
          <div className="spot-side reveal">
            <span className="small muted">{t.title} i {site.city}</span>
            <p>
              {t.yearsExperience != null
                ? `${t.yearsExperience} år med at hjælpe folk stærkere. Du får en plan, der passer til din krop og din hverdag, og en træner, der følger med.`
                : "Du får en plan, der passer til din krop og din hverdag, og en træner, der følger med."}
            </p>
          </div>
          <TiltCard className="spot-card reveal clip">
            {t.photo ? <img src={t.photo} alt={site.trainerName} /> : <Avatar name={site.trainerName} size={220} />}
            <span className="spot-card-name">
              <b>{site.trainerName}</b>
              <span>{t.title}</span>
            </span>
          </TiltCard>
          <div className="spot-side right reveal d2">
            <div className="spot-quote">
              <QuoteCarousel quotes={site.quotes} />
            </div>
            <button className="btn ghost" onClick={() => nav("om")}>
              Mere om mig
              <Icon name="arrow-right" size={16} />
            </button>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2 className="reveal">Sådan starter du</h2>
          <div className="steps">
            {site.steps.map((s, i) => (
              <div className={`step reveal d${i + 1}`} key={s.title}>
                <span className="step-n">{String(i + 1).padStart(2, "0")}</span>
                <h3>{s.title}</h3>
                <p className="muted">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="cta-row reveal">
            <button className="btn lg" onClick={() => nav("tilmeld")}>
              Tilmeld dig
              <Icon name="arrow-right" size={20} />
            </button>
            <TrustBox />
          </div>
        </div>
      </section>
    </>
  );
}

function Offers() {
  const { nav } = useRouter();
  return (
    <section className="hero about page-x">
      <div className="wrap stack-lg">
        <div className="page-head">
          <h1>
            <span className="line">
              <span>Hvad tilbyder jeg</span>
            </span>
          </h1>
          <p className="lead">
            Jeg træner med dig ud fra det, du vil opnå. De fleste forløb blander
            de tre former, men vægten ligger forskelligt. Er du i tvivl om, hvad
            der passer til dig, finder vi ud af det til opstartsmødet.
          </p>
        </div>
        <div className="editorial">
          {OFFERS.map((o, i) => (
            <article key={o.id} className={`ed-row${i % 2 ? " flip" : ""}`}>
              <div className="ed-media reveal clip">
                <div className="ed-img" style={bg(img(o.photo))} aria-hidden="true" />
              </div>
              <div className="ed-body stack reveal d1">
                <span className="ed-no">{String(i + 1).padStart(2, "0")}</span>
                <h2>{o.title}</h2>
                {o.text.map((t) => (
                  <p key={t}>{t}</p>
                ))}
                <div className="offer-gets">
                  <h3 className="small-head">Hvad får du ud af forløbet?</h3>
                  <ul className="checks">
                    {o.includes.map((x) => (
                      <li key={x.title}>
                        <Icon name="check" size={16} />
                        <span>
                          <b>{x.title}.</b> {x.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          ))}
        </div>
        <Prices />
        <div className="offer-cta big reveal">
          <h2>Book et opstartsmøde</h2>
          <p>Udfyld et kort skema, og vælg en tid, der passer dig.</p>
          <button className="btn lg" onClick={() => nav("tilmeld")}>
            Tilmeld og book
            <Icon name="arrow-right" size={20} />
          </button>
        </div>
      </div>
    </section>
  );
}

/** Pakker og priser, når Martin har slået dem til under "Priser" */
function Prices() {
  const db = useDb();
  const { nav } = useRouter();
  const pkgs = db.pricing.packages.filter((p) => p.active && p.name && p.price);
  if (!db.pricing.showOnSite || pkgs.length === 0) return null;
  return (
    <section className="stack" id="priser">
      <h2>Priser</h2>
      <div className="price-grid">
        {pkgs.map((p) => (
          <button
            key={p.id}
            type="button"
            className="price-card glass reveal pick"
            onClick={() => {
              try {
                sessionStorage.setItem("martinpt.pakke", p.id);
              } catch {}
              nav("tilmeld");
            }}
          >
            <h3>{p.name}</h3>
            <p className="price">
              <b>{kr(p.price!)}</b> <span className="muted">/ md.</span>
            </p>
            {p.description && <p className="muted">{p.description}</p>}
            {p.features.length > 0 && (
              <ul className="checks">
                {p.features.map((x) => (
                  <li key={x}>
                    <Icon name="check" size={16} />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
            )}
            <span className="btn" style={{ marginTop: "auto" }}>
              Vælg og tilmeld
              <Icon name="arrow-right" size={18} />
            </span>
          </button>
        ))}
      </div>
      <p className="small muted">Priserne er inkl. moms. Du betaler først, når du har talt med {site.trainerName}.</p>
    </section>
  );
}

function About() {
  const { nav } = useRouter();
  return <AboutContent onSignup={() => nav("tilmeld")} />;
}

/** "Om mig" bygget fra trænerens profil. Bruges også som forhåndsvisning i admin. */
export function AboutContent({ onSignup }: { onSignup?: () => void }) {
  const db = useDb();
  const t = db.trainer;
  const paragraphs = t.bio
    .split(/\n\s*\n/)
    .map((x) => x.trim())
    .filter(Boolean);
  return (
    <section className="hero about page-x">
      <div className="wrap stack-lg">
        <div className="about-hero">
          <div className="about-portrait reveal clip">
            {t.photo ? (
              <img src={t.photo} alt={site.trainerName} />
            ) : (
              <Avatar name={site.trainerName} size={220} />
            )}
          </div>
          <div className="stack about-intro" style={{ gap: 14, minWidth: 0 }}>
            <span className="small muted reveal">
              {t.title} i {site.city}
            </span>
            <h1>
              <span className="line">
                <span>Hej, jeg hedder</span>
              </span>{" "}
              <span className="line">
                <em>{site.trainerName}</em>
              </span>
            </h1>
            <div className="about-quotes">
              <QuoteCarousel
                quotes={
                  t.quote && !site.quotes.includes(t.quote)
                    ? [t.quote, ...site.quotes]
                    : site.quotes
                }
              />
            </div>
            <div className="row" style={{ gap: 18 }}>
              {t.yearsExperience != null && (
                <span className="stat">
                  <b>{t.yearsExperience}</b>
                  <span className="small muted">år som træner</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="split-photo" style={{ alignItems: "start" }}>
          <div className="stack-lg reveal">
            <div className="prose about-prose">
              {paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            {t.specialties.length > 0 && (
              <div className="stack" style={{ gap: 10 }}>
                <h3>Det hjælper jeg med</h3>
                <div className="row" style={{ gap: 8 }}>
                  {t.specialties.map((x) => (
                    <span
                      key={x}
                      className="pill accent"
                      style={{ fontSize: "0.9rem", padding: "6px 12px" }}
                    >
                      <Icon name="check" size={14} />
                      {x}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {t.education.length > 0 && (
              <div className="stack" style={{ gap: 10 }}>
                <h3>Uddannelse og kurser</h3>
                <ul className="checklist">
                  {t.education.map((x) => (
                    <li
                      key={x}
                      className="done"
                      style={{ background: "var(--surface-2)" }}
                    >
                      <span className="tick">
                        <Icon name="trophy" size={16} />
                      </span>
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="stack-lg">
            <img
              src={photos.trainer}
              alt="Personlig træning med spotter ved bænkpres"
              loading="lazy"
            />
            <div className="panel stack" style={{ gap: 10 }}>
              <span className="label">Kontakt</span>
              <CopyText text={site.email} />
              {site.phone && (
                <span className="row" style={{ gap: 8, fontWeight: 600 }}>
                  <Icon name="phone" size={18} />
                  {site.phone}
                </span>
              )}
              {t.instagram && (
                <span className="row" style={{ gap: 8, fontWeight: 600 }}>
                  <Icon name="share" size={18} />
                  {t.instagram}
                </span>
              )}
            </div>
            {onSignup && (
              <button className="btn lg block" onClick={onSignup}>
                Tilmeld dig og book opstartsmøde
                <Icon name="arrow-right" size={20} />
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Login() {
  const { nav } = useRouter();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [noTrainer, setNoTrainer] = useState(false);
  useEffect(() => {
    void hasTrainer().then((h) => setNoTrainer(!h));
  }, []);
  return (
    <div className="photo-page">
      <div className="photo-bg" style={bg(photos.login)} aria-hidden="true" />
      <section className="signup wrap">
        <h1>Log ind</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Se dit program, book tider og skriv til {site.trainerName}.
        </p>
        <form
          className="panel stack"
          style={{ marginTop: 20 }}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setInfo("");
            const r = await login(email, pw);
            setBusy(false);
            if (!r.ok) setErr(r.error);
            else nav("");
          }}
        >
          <Field label="E-mail">
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </Field>
          <Field label="Adgangskode">
            <input
              id="login-pw"
              type="password"
              autoComplete="current-password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              required
            />
          </Field>
          {err && <p className="error">{err}</p>}
          {info && <p className="notice info">{info}</p>}
          <button className="btn lg block" disabled={busy}>
            {busy ? "Logger ind …" : "Log ind"}
          </button>
          <button
            type="button"
            className="btn quiet sm"
            onClick={async () => {
              if (!/^\S+@\S+\.\S+$/.test(email))
                return setErr(
                  "Skriv din e-mail ovenfor, så sender vi et link.",
                );
              setErr("");
              const r = await sendPasswordReset(email);
              if (!r.ok) setErr(r.error);
              else
                setInfo(
                  `Vi har sendt et link til ${email.trim()}, hvor du kan vælge en ny adgangskode.`,
                );
            }}
          >
            Glemt adgangskode?
          </button>
          <button
            type="button"
            className="btn quiet"
            onClick={() => nav("tilmeld")}
          >
            Ny kunde? Tilmeld dig
            <Icon name="arrow-right" size={16} />
          </button>
        </form>
        {noTrainer && <CreateTrainer onDone={() => setNoTrainer(false)} />}
      </section>
    </div>
  );
}

/** Vises kun, indtil trænerkontoen er oprettet */
function CreateTrainer({ onDone }: { onDone: () => void }) {
  const { nav } = useRouter();
  const [f, setF] = useState({ name: "", email: "", pw: "" });
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="panel stack"
      style={{ marginTop: 16 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (f.pw.length < 8)
          return setErr("Adgangskoden skal være mindst 8 tegn.");
        setBusy(true);
        const r = await createTrainer(f.name, f.email, f.pw);
        setBusy(false);
        if (!r.ok) return setErr(r.error);
        if (r.confirm)
          setMsg(
            `Tjek ${f.email} og klik på linket for at bekræfte. Log derefter ind her.`,
          );
        else {
          onDone();
          nav("");
        }
      }}
    >
      <p className="label">Første gang: opret trænerkontoen</p>
      <p className="small muted">Kun første gang.</p>
      <Field label="Navn">
        <input
          id="tr-name"
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
          required
        />
      </Field>
      <Field label="E-mail">
        <input
          id="tr-email"
          type="email"
          value={f.email}
          onChange={(e) => setF({ ...f, email: e.target.value })}
          required
        />
      </Field>
      <Field label="Adgangskode" hint="mindst 8 tegn">
        <input
          id="tr-pw"
          type="password"
          autoComplete="new-password"
          value={f.pw}
          onChange={(e) => setF({ ...f, pw: e.target.value })}
          required
        />
      </Field>
      {err && <p className="error">{err}</p>}
      {msg && <p className="notice info">{msg}</p>}
      <button className="btn" disabled={busy}>
        Opret trænerkonto
      </button>
    </form>
  );
}

const STEPS = [
  "Om dig",
  "Dine mål",
  "Din træning",
  "Skader og samtykke",
  "Opstartsmøde",
];

function Signup() {
  const { nav } = useRouter();
  const pkgs = useDb().pricing.packages.filter((p) => p.active && p.name && p.price);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [f, setF] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    goals: [] as string[],
    goalText: "",
    obstacles: "",
    daysPerWeek: 2,
    sessionMinutes: 60,
    experience: "Ny til styrketræning" as Experience,
    trainingPlaces: ["Fitnesscenter"] as string[],
    hasInjury: null as boolean | null,
    injuryAreas: [] as string[],
    injuries: "",
    consentData: false,
    consentHealth: false,
    booking: null as string | null,
    bookingNote: "",
    packageId: (() => {
      try {
        return sessionStorage.getItem("martinpt.pakke") ?? "";
      } catch {
        return "";
      }
    })(),
  });
  const [earlier, setEarlier] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmMail, setConfirmMail] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) =>
    setF((x) => ({ ...x, [k]: v }));
  const toggleIn = (k: "goals" | "trainingPlaces" | "injuryAreas", v: string) =>
    set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);

  const validate = (): string => {
    if (step === 0) {
      if (f.name.trim().split(/\s+/).length < 2) return "Skriv dit fulde navn.";
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return "Skriv en gyldig e-mail.";
      if (f.password.length < 8) return "Adgangskoden skal være mindst 8 tegn.";
    }
    if (step === 1 && f.goals.length === 0) return "Vælg mindst ét mål.";
    if (step === 2 && f.trainingPlaces.length === 0)
      return "Vælg mindst ét sted, du vil træne.";
    if (step === 3) {
      if (f.hasInjury === null)
        return "Svar ja eller nej til spørgsmålet om skader.";
      if (f.hasInjury && f.injuryAreas.length === 0 && !f.injuries.trim())
        return "Vælg hvor det gør ondt, eller skriv det kort.";
      if (!f.consentData)
        return "Sæt flueben ved handelsbetingelserne for at fortsætte.";
      if (f.hasInjury && !f.consentHealth)
        return "Du skal give samtykke til, at jeg gemmer oplysningerne om din skade.";
    }
    return "";
  };

  const next = async () => {
    const e = validate();
    setErr(e);
    if (e) return;
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      window.scrollTo({ top: 0 });
      return;
    }
    setSending(true);
    const r = await signup({
      name: f.name,
      email: f.email,
      phone: f.phone,
      password: f.password,
      bookingStart: f.booking,
      bookingNote: f.bookingNote,
      intake: {
        goals: f.goals,
        goalText: f.goalText,
        obstacles: f.obstacles,
        daysPerWeek: f.daysPerWeek,
        sessionMinutes: f.sessionMinutes,
        experience: f.experience,
        trainingPlaces: f.trainingPlaces,
        hasInjury: !!f.hasInjury,
        injuryAreas: f.hasInjury ? f.injuryAreas : [],
        injuries: f.hasInjury ? f.injuries : "",
        consentData: f.consentData,
        termsAcceptedAt: new Date().toISOString(),
        consentHealth: !!f.hasInjury && f.consentHealth,
        ...(f.packageId ? { packageId: f.packageId } : {}),
      },
    });
    setSending(false);
    if (!r.ok) {
      setErr(r.error);
      setStep(0);
    } else if (r.confirm) setConfirmMail(true);
    else nav("");
  };

  if (confirmMail)
    return (
      <div className="photo-page">
        <div
          className="photo-bg"
          style={bg(photos.signup)}
          aria-hidden="true"
        />
        <section className="signup wrap">
          <div className="panel stack" style={{ marginTop: 24 }}>
            <Icon name="check" size={30} />
            <h1>Tjek din e-mail</h1>
            <p>
              Vi har sendt et link til <b>{f.email}</b>. Klik på det for at
              bekræfte din e-mail, så er din profil klar.{" "}
              {f.booking ? "Din tid til opstartsmødet er allerede booket." : ""}
            </p>
            <p className="small muted">
              Kan du ikke finde mailen, så kig i spam.
            </p>
          </div>
        </section>
      </div>
    );

  return (
    <div className="photo-page">
      <div className="photo-bg" style={bg(photos.signup)} aria-hidden="true" />
      <section className="signup wrap">
        <div className="signup-top">
          <button
            type="button"
            className="icon-btn"
            aria-label={step > 0 ? "Tilbage" : "Til forsiden"}
            onClick={() =>
              step > 0 ? (setErr(""), setStep(step - 1)) : nav("")
            }
          >
            <Icon name="chevron-left" />
          </button>
          <span className="step-badge">
            Trin {step + 1} af {STEPS.length}
          </span>
        </div>
        <h1>{STEPS[step]}</h1>
        <div className="progress" aria-hidden="true">
          {STEPS.map((s, i) => (
            <div key={s} className={i <= step ? "on" : ""} />
          ))}
        </div>

        <form
          className="panel stack-lg"
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          {step === 0 && pkgs.length > 0 && (
            <Field label="Pakke" hint="valgfrit, I kan aftale det til opstartsmødet">
              <select id="su-pkg" value={f.packageId} onChange={(e) => set("packageId", e.target.value)}>
                <option value="">Ved ikke endnu</option>
                {pkgs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} · {kr(p.price!)}/md.
                  </option>
                ))}
              </select>
            </Field>
          )}
          {step === 0 && (
            <div className="fields">
              <Field label="Fulde navn">
                <input
                  id="su-name"
                  value={f.name}
                  onChange={(e) => set("name", e.target.value)}
                  autoComplete="name"
                />
              </Field>
              <Field label="Telefon">
                <input
                  id="su-phone"
                  type="tel"
                  value={f.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  autoComplete="tel"
                />
              </Field>
              <Field label="E-mail">
                <input
                  id="su-email"
                  type="email"
                  value={f.email}
                  onChange={(e) => set("email", e.target.value)}
                  autoComplete="email"
                />
              </Field>
              <Field label="Vælg adgangskode" hint="mindst 8 tegn">
                <input
                  id="su-pw"
                  type="password"
                  value={f.password}
                  onChange={(e) => set("password", e.target.value)}
                  autoComplete="new-password"
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <>
              <div className="q-block">
                <h3>Hvad vil du opnå?</h3>
                <p className="small muted">Vælg gerne flere.</p>
                <div className="opts">
                  {GOAL_OPTIONS.map(([g, icon]) => {
                    const on = f.goals.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        className="opt"
                        aria-pressed={on}
                        onClick={() => toggleIn("goals", g)}
                      >
                        <span className="opt-ico">
                          <Icon name={icon} size={18} />
                        </span>
                        {g}
                        <span className="opt-box">
                          {on && <Icon name="check" size={14} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="q-block">
                <Field
                  label="Hvad vil du gerne kunne om 3 måneder?"
                  hint="med dine egne ord"
                >
                  <textarea
                    id="su-goaltext"
                    value={f.goalText}
                    onChange={(e) => set("goalText", e.target.value)}
                    placeholder="Fx løbe 5 km uden pause, eller tage 10 armstrækninger"
                  />
                </Field>
              </div>
              <div className="q-block">
                <Field
                  label="Hvad har gjort det svært at holde fast før?"
                  hint="valgfrit"
                >
                  <textarea
                    id="su-obstacles"
                    value={f.obstacles}
                    onChange={(e) => set("obstacles", e.target.value)}
                    placeholder="Fx travlhed, manglende motivation eller usikkerhed i centret"
                  />
                </Field>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="q-block">
                <h3>Hvor mange gange om ugen kan du træne?</h3>
                <div className="num-pick">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={f.daysPerWeek === n}
                      onClick={() => set("daysPerWeek", n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="q-block">
                <h3>Hvor lang tid har du pr. træning?</h3>
                <div className="choice-grid">
                  {SESSION_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="choice"
                      aria-label={duration(m)}
                      aria-pressed={f.sessionMinutes === m}
                      onClick={() => set("sessionMinutes", m)}
                    >
                      {m < 60 ? (
                        duration(m)
                      ) : (
                        <>
                          {duration(60 * Math.floor(m / 60))}
                          {m % 60 ? (
                            <>
                              <br />
                              {m % 60} min.
                            </>
                          ) : null}
                        </>
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div className="q-block">
                <h3>Hvor meget erfaring har du?</h3>
                <div className="opts">
                  {EXPERIENCE_OPTIONS.map((o) => {
                    const on = f.experience === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        className="opt"
                        aria-pressed={on}
                        onClick={() => set("experience", o.value)}
                      >
                        <span className="grow">
                          <b style={{ display: "block" }}>{o.value}</b>
                          <span className="small muted">{o.text}</span>
                        </span>
                        <span className="opt-box round">
                          {on && <Icon name="check" size={14} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="q-block">
                <h3>Hvor vil du træne?</h3>
                <p className="small muted">Vælg gerne flere.</p>
                <div className="opts">
                  {PLACE_OPTIONS.map(([pl, icon]) => {
                    const on = f.trainingPlaces.includes(pl);
                    return (
                      <button
                        key={pl}
                        type="button"
                        className="opt"
                        aria-pressed={on}
                        onClick={() => toggleIn("trainingPlaces", pl)}
                      >
                        <span className="opt-ico">
                          <Icon name={icon} size={18} />
                        </span>
                        {pl}
                        <span className="opt-box">
                          {on && <Icon name="check" size={14} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="q-block">
                <div className="row-between">
                  <h3 style={{ maxWidth: "30ch" }}>
                    Har du skader eller smerter, jeg skal tage hensyn til?
                  </h3>
                  <YesNo
                    name="Skader eller smerter"
                    value={f.hasInjury}
                    onChange={(v) => set("hasInjury", v)}
                  />
                </div>
                <p className="small muted">Også gamle skader.</p>
              </div>
              {f.hasInjury && (
                <>
                  <div className="q-block">
                    <h3>Hvor sidder det?</h3>
                    <div className="toggle-group">
                      {INJURY_AREAS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          className="toggle"
                          aria-pressed={f.injuryAreas.includes(a)}
                          onClick={() => toggleIn("injuryAreas", a)}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="q-block">
                    <Field label="Fortæl kort, hvad der er sket">
                      <textarea
                        id="su-injuries"
                        value={f.injuries}
                        onChange={(e) => set("injuries", e.target.value)}
                        placeholder="Fx opereret i knæet for to år siden. Det kan hæve efter lange gåture."
                      />
                    </Field>
                  </div>
                </>
              )}
              <div className="q-block stack">
                <h3>Samtykke</h3>
                <label className="check">
                  <input
                    id="su-c1"
                    type="checkbox"
                    checked={f.consentData}
                    onChange={(e) => set("consentData", e.target.checked)}
                  />
                  <span>
                    Jeg accepterer{" "}
                    <a href="/betingelser" target="_blank" rel="noreferrer">
                      handelsbetingelserne
                    </a>{" "}
                    og har læst{" "}
                    <a href="/privatliv" target="_blank" rel="noreferrer">
                      privatlivspolitikken
                    </a>
                    .
                  </span>
                </label>
                {f.hasInjury && (
                  <label className="check">
                    <input
                      id="su-c2"
                      type="checkbox"
                      checked={f.consentHealth}
                      onChange={(e) => set("consentHealth", e.target.checked)}
                    />
                    <span>
                      Jeg giver udtrykkeligt samtykke til, at {site.trainerName}{" "}
                      gemmer oplysningerne om min skade. Jeg kan trække
                      samtykket tilbage.
                    </span>
                  </label>
                )}
              </div>
            </>
          )}

          {step === 4 && (
            <div className="stack">
              <p className="muted" style={{ maxWidth: "62ch" }}>
                Vælg en tid til opstartsmødet. Jeg anbefaler cirka en uge frem,
                så jeg har dit program klar.
              </p>
              {f.booking && (
                <p className="notice info">
                  <Icon name="calendar" size={20} />
                  <span>
                    Valgt: <b>{dayLong(f.booking)}</b> kl. {time(f.booking)}
                  </span>
                </p>
              )}
              <SlotPicker
                from={plusDays(earlier ? 2 : 7)}
                days={earlier ? 19 : 14}
                value={f.booking}
                onChange={(v) => set("booking", v)}
                highlightFrom={earlier ? plusDays(7) : undefined}
              />
              <div className="row">
                {!earlier && (
                  <button
                    type="button"
                    className="btn quiet sm"
                    onClick={() => setEarlier(true)}
                  >
                    Vis tidligere tider
                  </button>
                )}
                {f.booking && (
                  <button
                    type="button"
                    className="btn quiet sm"
                    onClick={() => set("booking", null)}
                  >
                    Fjern valgt tid
                  </button>
                )}
              </div>
              {f.booking && (
                <label className="field">
                  <span>
                    Er der noget, du gerne vil tale om?{" "}
                    <span className="hint">valgfri</span>
                  </span>
                  <textarea
                    id="su-booking-note"
                    value={f.bookingNote}
                    onChange={(e) => set("bookingNote", e.target.value)}
                    placeholder="Fx at du vil have hjælp til knæet, eller at du gerne vil starte med kost"
                  />
                </label>
              )}
            </div>
          )}

          {err && (
            <p className="error" role="alert">
              {err}
            </p>
          )}
          <button className="btn lg block" disabled={sending}>
            {sending
              ? "Opretter profil …"
              : step < STEPS.length - 1
                ? "Næste"
                : f.booking
                  ? "Opret profil og book"
                  : "Opret profil uden at booke"}
            <Icon name="arrow-right" size={20} />
          </button>
        </form>
      </section>
    </div>
  );
}
