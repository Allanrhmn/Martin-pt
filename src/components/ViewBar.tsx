// Bjælken øverst, når træneren ser appen som en af sine kunder.
import React, { useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import type { Profile } from '../data/types'
import { useRouter } from '../router'

export function ViewBar({ client }: { client: Profile }) {
  const { nav } = useRouter()
  useLayoutEffect(() => {
    document.body.classList.add('viewing')
    return () => document.body.classList.remove('viewing')
  }, [])
  return createPortal(
    <div className="view-bar" role="region" aria-label="Visning som kunde">
      <p>
        <b>Du ser appen som {client.name}</b>
        <span>Intet bliver gemt eller sendt</span>
      </p>
      <button type="button" aria-label="Tilbage til admin" onClick={() => nav(`admin/kunder/${client.id}`)}>
        Tilbage<i> til admin</i>
      </button>
    </div>,
    document.body,
  )
}
