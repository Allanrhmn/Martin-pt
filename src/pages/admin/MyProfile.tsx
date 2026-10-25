import React, { useRef, useState } from 'react'
import { useRouter } from '../../router'
import { useDb } from '../../data/store'
import { saveTrainer } from '../../data/api'
import type { TrainerProfile } from '../../data/types'
import { site } from '../../config'
import { PageHead } from '../../components/Shell'
import { Avatar, Field, useToast } from '../../components/ui'
import { Icon } from '../../components/icons'

/** Skalerer et billede ned til maks 640 px og returnerer det som data-URL */
function resizeImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const max = 640
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k)
      c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => reject(new Error('Billedet kunne ikke læses'))
    img.src = url
  })
}

const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean)

export function MyProfile() {
  const db = useDb()
  const { nav } = useRouter()
  const toast = useToast()
  const [t, setT] = useState<TrainerProfile>(() => structuredClone(db.trainer))
  const [spec, setSpec] = useState(db.trainer.specialties.join('\n'))
  const [edu, setEdu] = useState(db.trainer.education.join('\n'))
  const [err, setErr] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const set = <K extends keyof TrainerProfile>(k: K, v: TrainerProfile[K]) => setT((x) => ({ ...x, [k]: v }))
  const badLink = t.videoLink && !/^https:\/\//.test(t.videoLink)

  return (
    <>
      <PageHead
        title="Min profil"
        sub="Det her vises for kunderne på “Om mig” og i beskederne."
        actions={
          <button className="btn ghost" onClick={() => nav('admin/profil/vis')}>
            <Icon name="user" size={18} />
            Se siden som kunde
          </button>
        }
      />
      <form
        className="stack-lg"
        onSubmit={(e) => {
          e.preventDefault()
          if (badLink) return
          saveTrainer({ ...t, specialties: lines(spec), education: lines(edu) })
          toast('Profilen er gemt')
        }}
      >
        <section className="panel profile-photo">
          <Avatar name={site.trainerName} photo={t.photo} size={140} />
          <div className="stack" style={{ gap: 10 }}>
            <h3>Profilbillede</h3>
            <p className="small muted">Brug et billede, hvor man kan se dit ansigt tydeligt. Gerne i træningstøj eller i centret.</p>
            <div className="row">
              <button type="button" className="btn" onClick={() => file.current?.click()}>
                <Icon name="plus" size={18} />
                Upload billede
              </button>
              {t.photo && (
                <button type="button" className="btn quiet" onClick={() => set('photo', '')}>
                  Fjern
                </button>
              )}
            </div>
            <input
              ref={file}
              id="mp-photo"
              type="file"
              accept="image/*"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                try {
                  set('photo', await resizeImage(f))
                  setErr('')
                } catch {
                  setErr('Billedet kunne ikke læses. Prøv et JPG- eller PNG-billede.')
                }
              }}
            />
            {err && <p className="error">{err}</p>}
          </div>
        </section>

        <section className="panel stack">
          <div className="fields">
            <Field label="Titel">
              <input id="mp-title" value={t.title} onChange={(e) => set('title', e.target.value)} placeholder="Personlig træner" />
            </Field>
            <Field label="År som træner">
              <input id="mp-years" type="number" min={0} value={t.yearsExperience ?? ''} onChange={(e) => set('yearsExperience', e.target.value === '' ? null : Number(e.target.value))} />
            </Field>
          </div>
          <Field label="Dit motto" hint="vises stort på din side">
            <input id="mp-quote" value={t.quote} onChange={(e) => set('quote', e.target.value)} />
          </Field>
          <Field label="Om dig" hint="lav et tomt linjeskift mellem afsnit">
            <textarea id="mp-bio" rows={8} value={t.bio} onChange={(e) => set('bio', e.target.value)} />
          </Field>
        </section>

        <section className="panel">
          <div className="fields">
            <Field label="Specialer" hint="ét pr. linje">
              <textarea id="mp-spec" rows={5} value={spec} onChange={(e) => setSpec(e.target.value)} />
            </Field>
            <Field label="Uddannelse og kurser" hint="ét pr. linje">
              <textarea id="mp-edu" rows={5} value={edu} onChange={(e) => setEdu(e.target.value)} />
            </Field>
          </div>
        </section>

        <section className="panel stack">
          <h3>Videokald</h3>
          <p className="small muted">Indsæt dit faste link fra Google Meet, Zoom eller Teams. Det bruges, når du eller en kunde trykker “Videokald”.</p>
          <Field label="Link til videokald">
            <input id="mp-video" type="url" value={t.videoLink} onChange={(e) => set('videoLink', e.target.value.trim())} placeholder="https://meet.google.com/…" />
          </Field>
          {badLink && <p className="error">Linket skal starte med https://</p>}
          <Field label="Instagram" hint="valgfrit">
            <input id="mp-insta" value={t.instagram} onChange={(e) => set('instagram', e.target.value.trim())} placeholder="@martinpt" />
          </Field>
        </section>

        <div>
          <button className="btn lg">Gem profil</button>
        </div>
      </form>
    </>
  )
}
