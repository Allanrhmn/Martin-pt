// Kort, hvor man slår push-beskeder til på den enhed, man sidder med.
// compact: lille linje over beskederne, som kan lukkes. Ellers et panel til profil/kontakt.
import React, { useEffect, useState } from 'react'
import { disablePush, enablePush, pushState, type PushState } from '../lib/push'
import { isViewing } from '../data/store'
import { Icon } from './icons'
import { LoadButton, useToast } from './ui'

const HIDE_KEY = 'energizeme-push-hint'

export function PushCard({ compact }: { compact?: boolean }) {
  const toast = useToast()
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [hidden, setHidden] = useState(() => compact && !isViewing() && localStorage.getItem(HIDE_KEY) === '1')
  useEffect(() => {
    void pushState().then(setState)
  }, [])

  if (!state || state === 'unsupported' || hidden) return null
  if (compact && (state === 'on' || state === 'denied')) return null

  const turnOn = async () => {
    setBusy(true)
    const r = await enablePush()
    setBusy(false)
    if (!r.ok) return toast(r.error)
    setState('on')
    toast('Notifikationer er slået til')
  }
  const turnOff = async () => {
    setBusy(true)
    await disablePush().catch(() => {})
    setBusy(false)
    setState('off')
  }

  const text =
    state === 'install'
      ? 'Få besked på din iPhone, når der kommer nye beskeder: tryk på Del-knappen i Safari og vælg Føj til hjemmeskærm. Åbn appen derfra, og slå notifikationer til her.'
      : state === 'denied'
        ? 'Notifikationer er blokeret. Du kan slå dem til i telefonens eller browserens indstillinger.'
        : state === 'on'
          ? 'Du får besked på denne enhed, når der kommer nye beskeder og bookinger.'
          : 'Få besked på denne enhed, når der kommer nye beskeder og bookinger, også når appen er lukket.'

  return (
    <section className={`push-card ${compact ? 'compact' : 'panel'}`}>
      <Icon name="bell" size={20} />
      <div className="grow">
        {!compact && <h3>Notifikationer</h3>}
        <p className={compact ? 'small' : 'small muted'}>{text}</p>
      </div>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        {state === 'off' && (
          <LoadButton className="btn sm" loading={busy} loadingText="Slår til" onClick={turnOn}>
            Slå til
          </LoadButton>
        )}
        {state === 'on' && (
          <LoadButton className="btn ghost sm" loading={busy} loadingText="Slår fra" onClick={turnOff}>
            Slå fra
          </LoadButton>
        )}
        {compact && (
          <button
            className="icon-btn sm"
            aria-label="Skjul"
            onClick={() => {
              if (!isViewing()) localStorage.setItem(HIDE_KEY, '1')
              setHidden(true)
            }}
          >
            <Icon name="x" size={16} />
          </button>
        )}
      </div>
    </section>
  )
}
