import React, { useEffect, useRef, useState } from 'react'

/** Citater, der skifter af sig selv. Tryk eller swipe for næste. Står stille, mens musen er over. */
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
      onClick={() => go(1)}
      title={n > 1 ? 'Tryk for næste' : undefined}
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
    </div>
  )
}
