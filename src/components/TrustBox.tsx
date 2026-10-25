import React from 'react'

const REVIEW_URL = 'https://dk.trustpilot.com/evaluate/energizeme.dk'

/**
 * Link til at anmelde på Trustpilot. Vi bruger ikke Trustpilots egen boks (iframe),
 * da den ikke passer til sidens design og sætter tredjepartscookies.
 */
export function TrustBox() {
  return (
    <a className="tp-link" href={REVIEW_URL} target="_blank" rel="noopener noreferrer">
      <span className="tp-star" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M12 2l2.9 6.9 7.1.6-5.4 4.7 1.6 7.1L12 17.6 5.8 21.3l1.6-7.1L2 9.5l7.1-.6L12 2z" /></svg>
      </span>
      <span className="tp-text">
        <b>Anmeld os på Trustpilot</b>
        <span>Det tager et minut</span>
      </span>
      <svg className="tp-arrow" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </a>
  )
}
