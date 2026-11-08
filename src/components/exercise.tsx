import React from 'react'
import BodyModel from 'react-body-highlighter'
import type { Exercise, MuscleGroup } from '../data/types'
import { exerciseArt, groupPhoto } from '../lib/images'
import { MG } from './ui'
import { Icon } from './icons'


/** Animeret tegning af øvelsen (3 billeder), vist på mørk baggrund. Egne øvelser får et foto af muskelgruppen. */
export function ExerciseArt({ ex, size = 56, still = false }: { ex?: Pick<Exercise, 'slug' | 'group' | 'name'>; size?: number; still?: boolean }) {
  if (!ex) return <span className="ex-art" style={{ width: size, height: size }} />
  const art = exerciseArt(ex.slug)
  if (!art)
    return <img className="ex-art photo" src={groupPhoto(ex.group as MuscleGroup)} alt="" loading="lazy" style={{ width: size, height: size }} />
  return (
    <span
      className={`ex-art ${still ? '' : 'anim'}`}
      role="img"
      aria-label={`Tegning af ${ex.name}`}
      style={{ width: size, height: size, backgroundImage: `url("${art.url}")`, backgroundSize: art.size, backgroundPositionY: art.y }}
    />
  )
}

/** Muskelfigur forfra og bagfra med primære og sekundære muskler */
export function MuscleMap({ ex }: { ex: Exercise }) {
  const prim = ex.body ?? []
  const sec = ex.bodySecondary ?? []
  if (!prim.length && !sec.length) return null
  const data = [
    ...(sec.length ? [{ name: 'Sekundær', muscles: sec as never[], frequency: 1 }] : []),
    ...(prim.length ? [{ name: 'Primær', muscles: prim as never[], frequency: 2 }] : []),
  ]
  const common = { data, bodyColor: 'var(--body-base)', highlightedColors: ['var(--body-sec)', 'var(--accent)'], style: { width: '100%' } }
  return (
    <div className="muscle-map">
        <div className="muscle-fig">
          <BodyModel {...common} type="anterior" />
          <span className="small muted">Forfra</span>
        </div>
        <div className="muscle-fig">
          <BodyModel {...common} type="posterior" />
          <span className="small muted">Bagfra</span>
        </div>
    </div>
  )
}

/** Alt om en øvelse: tegning, muskler, udstyr, instruktion og trænerens egne noter og video */
/** YouTube-id fra et link (youtu.be, watch?v=, shorts, embed) */
export function youTubeId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/)
  return m ? m[1] : null
}

/** Videoen hentes først, når man trykker. Så sender vi ikke data til YouTube, før kunden selv vælger det. */
export function YouTubeVideo({ id, title }: { id: string; title: string }) {
  const [on, setOn] = React.useState(false)
  return (
    <div className="yt">
      {on ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
          title={`Video: ${title}`}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button type="button" className="yt-play" onClick={() => setOn(true)}>
          <span className="yt-icon" aria-hidden="true">
            <Icon name="video" size={22} />
          </span>
          <span>
            <b>Se video af øvelsen</b>
            <span className="small">Afspilles fra YouTube</span>
          </span>
        </button>
      )}
    </div>
  )
}

export function ExerciseInfo({ ex }: { ex: Exercise }) {
  return (
    <div className="stack-lg">
      <div className="ex-info-top">
        <ExerciseArt ex={ex} size={180} />
        <div className="stack" style={{ gap: 8, minWidth: 0 }}>
          <div className="row" style={{ gap: 6 }}>
            <MG group={ex.group} />
            {ex.level && <span className="pill">{ex.level}</span>}
          </div>
          <p>
            <b>Udstyr:</b> {ex.equipment || '–'}
          </p>
          {ex.muscle && (
            <p>
              <b>Primær muskel:</b> {ex.muscle}
            </p>
          )}
          {!!ex.secondary?.length && (
            <p>
              <b>Hjælper også:</b> {ex.secondary.join(', ')}
            </p>
          )}
          {ex.videoUrl && !youTubeId(ex.videoUrl) && (
            <a className="btn sm" href={ex.videoUrl} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start' }}>
              <Icon name="video" size={16} />
              Se video
            </a>
          )}
        </div>
      </div>
      {!ex.videoFile && ex.videoUrl && youTubeId(ex.videoUrl) && <YouTubeVideo id={youTubeId(ex.videoUrl)!} title={ex.name} />}
      {ex.videoFile && <video className="ex-video" src={ex.videoFile} controls playsInline preload="metadata" />}
      <MuscleMap ex={ex} />
      {ex.notes && (
        <div className="feedback stack" style={{ gap: 6 }}>
          <span className="label">Trænerens teknik-noter</span>
          <p className="pre">{ex.notes}</p>
        </div>
      )}
      {!!ex.steps?.length && (
        <div className="stack" style={{ gap: 8 }}>
          <h4>Sådan gør du</h4>
          <ol className="steps-list">
            {ex.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      )}
      {ex.slug && (
        <p className="small muted">
          Tegning: Bryl Lim, “Workout Guide”, baseret på Everkinetic.{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>CC BY-SA 4.0</a>
          
        </p>
      )}
    </div>
  )
}
