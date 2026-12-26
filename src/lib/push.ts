// Push-beskeder (Web Push): notifikationer på telefon og computer, også når appen er lukket.
// Enheden tilmeldes her og gemmes i Supabase (supabase/push.sql). Når der sendes en besked
// eller bookes en tid, beder appen funktionen supabase/functions/push om at give modtageren besked.
// På iPhone virker det kun, når appen er lagt på hjemmeskærmen (iOS 16.4 eller nyere).
import { supabase } from './supabase'
import { site } from '../config'
import { VIEW_BLOCKED, flush, isPreview, isViewing } from '../data/store'

export type PushState = 'unsupported' | 'install' | 'denied' | 'off' | 'on'

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  return (await reg?.pushManager.getSubscription()) ?? null
}

export async function pushState(): Promise<PushState> {
  // Enheden er trænerens, ikke kundens
  if (isViewing()) return 'off'
  if (!supported()) return ios() && !standalone() ? 'install' : 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  return (await currentSub()) ? 'on' : 'off'
}

function key(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

async function save(sub: PushSubscription) {
  const j = sub.toJSON()
  const { error } = await supabase.rpc('save_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: j.keys?.p256dh ?? '',
    p_auth: j.keys?.auth ?? '',
    p_user_agent: navigator.userAgent,
  })
  if (error) throw error
}

/** Spørger om lov og tilmelder enheden. Skal kaldes fra et tryk på en knap. */
export async function enablePush(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (isViewing()) return { ok: false, error: VIEW_BLOCKED }
  try {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') return { ok: false, error: 'Notifikationer blev ikke tilladt. Du kan slå dem til i telefonens eller browserens indstillinger.' }
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' })
    await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key(site.vapidPublicKey) }))
    await save(sub)
    return { ok: true }
  } catch (e) {
    console.error('push', e)
    return { ok: false, error: 'Notifikationer kunne ikke slås til. Prøv igen om lidt.' }
  }
}

export async function disablePush() {
  const sub = await currentSub()
  if (!sub) return
  await supabase.rpc('remove_push_subscription', { p_endpoint: sub.endpoint })
  await sub.unsubscribe()
}

/** Ved log ud: denne enhed skal ikke længere have den forrige brugers beskeder */
export async function forgetDevice() {
  if (!supported()) return
  const sub = await currentSub().catch(() => null)
  if (sub) await supabase.rpc('remove_push_subscription', { p_endpoint: sub.endpoint })
}

/** Efter login: har enheden allerede sagt ja, knyttes den til den, der er logget ind */
export async function resyncPush() {
  if (!supported() || Notification.permission !== 'granted') return
  const sub = await currentSub().catch(() => null)
  if (sub) await save(sub).catch(() => {})
}

/** Giv modtageren besked via push, når rækken er gemt */
export function notifyPush(table: 'messages' | 'bookings', id: string) {
  if (isPreview() || isViewing()) return
  window.setTimeout(() => {
    void flush()
      .then(() => supabase.functions.invoke('push', { body: { table, id } }))
      .catch(() => {})
  }, 0)
}
