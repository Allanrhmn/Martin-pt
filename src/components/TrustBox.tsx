import React, { useEffect, useRef, useState } from 'react'
import { readConsent, type Consent } from '../pages/public/Legal'
import { useTheme } from '../lib/theme'

const BUSINESS_UNIT = '6ade187a4716e8a5ad9e973f'
const REVIEW_URL = 'https://dk.trustpilot.com/review/energizeme.dk'
const SCRIPT = 'https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js'
/** Trustpilots gratis “Review Collector” */
const TEMPLATE = '56278e9abfbbba0bdcd568bc'

declare global {
  interface Window {
    Trustpilot?: { loadFromElement: (el: HTMLElement, force?: boolean) => void }
  }
}

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    if (window.Trustpilot) return resolve()
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`)
    const s = existing ?? document.createElement('script')
    s.addEventListener('load', () => resolve())
    s.addEventListener('error', () => reject())
    if (!existing) {
      s.src = SCRIPT
      s.async = true
      document.head.appendChild(s)
    }
  })
}

/**
 * Trustpilot-boksen. Den sætter tredjepartscookies, så den vises kun, hvis
 * besøgende har sagt ja til statistik. Ellers vises et almindeligt link.
 */
export function TrustBox() {
  const ref = useRef<HTMLDivElement>(null)
  const { isDark } = useTheme()
  const [ok, setOk] = useState(() => !!readConsent()?.statistics)
  useEffect(() => {
    const on = (e: Event) => setOk(!!(e as CustomEvent<Consent>).detail?.statistics)
    window.addEventListener('cookie-consent', on)
    return () => window.removeEventListener('cookie-consent', on)
  }, [])
  useEffect(() => {
    if (!ok || !ref.current) return
    loadScript()
      .then(() => ref.current && window.Trustpilot?.loadFromElement(ref.current, true))
      .catch(() => setOk(false))
  }, [ok, isDark])
  if (!ok)
    return (
      <a className="tp-link" href={REVIEW_URL} target="_blank" rel="noopener noreferrer">
        <span className="tp-star" aria-hidden="true">★</span>
        Anmeld os på Trustpilot
      </a>
    )
  return (
    <div
      ref={ref}
      className="trustpilot-widget"
      data-locale="da-DK"
      data-template-id={TEMPLATE}
      data-businessunit-id={BUSINESS_UNIT}
      data-style-height="52px"
      data-style-width="100%"
      data-theme={isDark ? 'dark' : 'light'}
      key={isDark ? 'dark' : 'light'}
    >
      <a href={REVIEW_URL} target="_blank" rel="noopener noreferrer">Trustpilot</a>
    </div>
  )
}
