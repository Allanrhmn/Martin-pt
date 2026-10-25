import React, { useEffect, useRef, useState } from 'react'

/** Citater, der skifter af sig selv. Kan swipes på telefon og stoppes med musen. */
export function QuoteCarousel({ quotes, interval = 5500 }: { quotes: string[]; interval?: number }) {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const touch = useRef<number | null>(null)
  const n = quotes.length
  const go = (d: number) => setI((x) => (x + d + n) % n)
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (paused || reduce || n < 2) return
    const t = window.setTimeout(() => go(1), interval)
    return () => window.clearTimeout(t)
  }, [i, paused, n, interval])
  if (!n) return null
  return (
    <div
      className="quotes"
      role="region"
      aria-roledescription="karrusel"
      aria-label="Citater"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => (touch.current = e.touches[0]!.clientX)}
      onTouchEnd={(e) => {
        if (touch.current == null) return
        const dx = e.changedTouches[0]!.clientX - touch.current
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
        touch.current = null
      }}
    >
      <div className="quotes-track">
        {quotes.map((q, k) => (
          <blockquote key={q} className={k === i ? 'on' : k === (i - 1 + n) % n ? 'prev' : ''} aria-hidden={k !== i}>
            “{q}”
          </blockquote>
        ))}
      </div>
      {n > 1 && (
        <div className="quotes-dots" role="tablist" aria-label="Vælg citat">
          {quotes.map((q, k) => (
            <button key={q} role="tab" aria-selected={k === i} aria-label={`Citat ${k + 1} af ${n}`} onClick={() => setI(k)}>
              <span style={k === i && !paused ? { animationDuration: `${interval}ms` } : undefined} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
