import React, { useEffect, useRef, useState } from 'react'

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Kort der vipper efter musen, som et samlekort i hånden */
export function TiltCard({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el || reduced() || !window.matchMedia('(hover: hover)').matches) return
    let raf = 0
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width - 0.5
      const y = (e.clientY - r.top) / r.height - 0.5
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--rx', `${(-y * 14).toFixed(2)}deg`)
        el.style.setProperty('--ry', `${(x * 18).toFixed(2)}deg`)
        el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`)
        el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`)
      })
    }
    const leave = () => {
      cancelAnimationFrame(raf)
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => (el.removeEventListener('pointermove', move), el.removeEventListener('pointerleave', leave), cancelAnimationFrame(raf))
  }, [])
  return (
    <div ref={ref} className={`tilt ${className}`}>
      <div className="tilt-inner">
        {children}
        <span className="tilt-shine" aria-hidden="true" />
      </div>
    </div>
  )
}

/** Kort intro første gang, siden åbnes i en session: logoet, så glider tæppet op */
export function Intro() {
  const [show, setShow] = useState(() => {
    try {
      if (reduced() || sessionStorage.getItem('martinpt.intro')) return false
      sessionStorage.setItem('martinpt.intro', '1')
      return true
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!show) return
    const t = window.setTimeout(() => setShow(false), 1900)
    return () => window.clearTimeout(t)
  }, [show])
  if (!show) return null
  return (
    <div className="intro" aria-hidden="true">
      <div className="intro-logo">
        <span className="intro-mark" />
      </div>
      <div className="intro-bar" />
    </div>
  )
}

/** Tal der tæller op fra 0, når det kommer ind på skærmen */
export function CountUp({ to, suffix = '', duration = 1400 }: { to: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [n, setN] = useState(() => (reduced() ? to : 0))
  useEffect(() => {
    const el = ref.current
    if (!el || reduced() || !('IntersectionObserver' in window)) return setN(to)
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / duration)
        setN(Math.round(to * (1 - Math.pow(1 - p, 3))))
        if (p < 1) raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
    })
    io.observe(el)
    return () => (io.disconnect(), cancelAnimationFrame(raf))
  }, [to, duration])
  return (
    <span ref={ref} className="count">
      <span aria-hidden="true">{n.toLocaleString('da-DK')}{suffix}</span>
      <span className="sr-only">{to.toLocaleString('da-DK')}{suffix}</span>
    </span>
  )
}
