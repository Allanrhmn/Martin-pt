import React, { Suspense, lazy, useEffect, useLayoutEffect, useState } from 'react'
import { RouterProvider, useRouter } from './router'
import { endPasswordRecovery, endView, startView, useIsTrainer, usePasswordRecovery, useSession, useStatus, useViewing } from './data/store'
import { setNewPassword } from './data/api'
import { Field, Modal, ToastProvider, useToast, Logo, Spinner } from './components/ui'
import { PublicSite } from './pages/public/Public'
import { Banners } from './components/Banners'
import { ViewBar } from './components/ViewBar'
// Trænerens og kundens app hentes først, når man er logget ind, så forsiden loader hurtigt
const AdminApp = lazy(() => import('./pages/admin/Admin').then((m) => ({ default: m.AdminApp })))
const ClientApp = lazy(() => import('./pages/client/Client').then((m) => ({ default: m.ClientApp })))
import { supabaseReady } from './lib/supabase'

// Under udvikling: /?preview=kunde eller /?preview=traener viser appen med eksempeldata
if (import.meta.env.DEV) {
  const who = new URLSearchParams(location.search).get('preview')
  if (who) void import('./dev/preview').then((m) => m.runPreview(who))
}

/** Viser fejl fra gem-køen som en besked nederst */
function ErrorToasts() {
  const toast = useToast()
  useEffect(() => {
    const on = (e: Event) => toast((e as CustomEvent<string>).detail)
    window.addEventListener('app-error', on)
    return () => window.removeEventListener('app-error', on)
  }, [toast])
  return null
}

/** Når man kommer fra linket i "Glemt adgangskode"-mailen */
function NewPassword() {
  const toast = useToast()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Modal
      title="Vælg en ny adgangskode"
      onClose={endPasswordRecovery}
      footer={
        <button
          className="btn"
          disabled={busy || pw.length < 8}
          onClick={async () => {
            setBusy(true)
            const r = await setNewPassword(pw)
            setBusy(false)
            if (!r.ok) return setErr(r.error)
            endPasswordRecovery()
            toast('Din adgangskode er skiftet')
          }}
        >
          Gem adgangskode
        </button>
      }
    >
      <Field label="Ny adgangskode" hint="mindst 8 tegn">
        <input id="new-pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      </Field>
      {err && <p className="error">{err}</p>}
    </Modal>
  )
}

function Loading() {
  return (
    <div className="boot" role="status" aria-label="Indlæser">
      <div className="boot-inner">
        <Logo />
        <Spinner kind="ellipsis" />
      </div>
    </div>
  )
}

function Routes() {
  const me = useSession()
  const status = useStatus()
  const recovery = usePasswordRecovery()
  const viewing = useViewing()
  const trainer = useIsTrainer()
  const { parts, nav } = useRouter()
  // Adressen bestemmer, om træneren ser appen som kunde. Så virker frem, tilbage og genindlæsning.
  const asClient = trainer && parts[0] === 'kunde'
  const switching = status === 'ready' && asClient !== !!viewing
  useLayoutEffect(() => {
    if (!switching) return
    if (!asClient) endView()
    else if (!startView()) nav('admin', true)
  }, [switching, asClient])
  if (!supabaseReady) return <p style={{ padding: 24 }}>Supabase er ikke sat op. Tilføj VITE_SUPABASE_URL og VITE_SUPABASE_ANON_KEY.</p>
  if (status === 'loading' || switching) return <Loading />
  return (
    <>
      {!me && <PublicSite />}
      {me && viewing && <ViewBar client={me} />}
      {me && (
        <Suspense fallback={<Loading />}>
          {me.role === 'trainer' && <AdminApp me={me} />}
          {me.role === 'client' && <ClientApp me={me} />}
        </Suspense>
      )}
      {recovery && me && <NewPassword />}
    </>
  )
}

export function App() {
  return (
    <RouterProvider>
      <ToastProvider>
        <ErrorToasts />
        <Routes />
        <Banners />
      </ToastProvider>
    </RouterProvider>
  )
}
