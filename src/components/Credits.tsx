import React from 'react'

/** Kreditering af øvelsestegninger og data. Kræves af CC BY-SA 4.0. */
export function Credits() {
  return (
    <details className="credits">
      <summary>Kilder og licenser</summary>
      <ul>
        <li>
          Øvelsesillustrationer: Bryl Lim, “Workout Guide” (<a href="https://github.com/bryllim/workout-guide" target="_blank" rel="noreferrer">github.com/bryllim/workout-guide</a>), baseret på Everkinetic (<a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">github.com/everkinetic/data</a>). Licens:{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. Ændringer: de tre billeder pr. øvelse er samlet i én fil og gjort mindre. Tegningerne vises på mørk baggrund.
        </li>
        <li>
          Øvelsesdata: free-exercise-db (<a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">github.com/yuhonas/free-exercise-db</a>), Unlicense (public domain).
        </li>
        <li>
          Muskelfiguren: react-body-highlighter, © 2020 GV79 (<a href="https://github.com/GV79/react-body-highlighter" target="_blank" rel="noreferrer">github.com/GV79/react-body-highlighter</a>), MIT.
        </li>
        <li>Fotos: Unsplash (Unsplash-licens) og Club Performance.</li>
      </ul>
    </details>
  )
}
