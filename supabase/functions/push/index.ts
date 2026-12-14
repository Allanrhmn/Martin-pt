// Push-beskeder til telefon og computer (Web Push), også når appen er lukket.
// Appen kalder funktionen lige efter, at en besked eller booking er gemt. Funktionen tjekker,
// at den, der kalder, er part i samtalen, finder modtagerens enheder og sender til dem.
// Kræver hemmelighederne VAPID_PUBLIC_KEY og VAPID_PRIVATE_KEY (Edge Functions → Secrets)
// og tabellen fra supabase/push.sql.
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'
import webpush from 'npm:web-push@3.6.7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const TRAINER = 'Martin'
const what: Record<string, string> = { Opstartsmøde: 'et opstartsmøde', Videokald: 'et videokald', Træning: 'en træning', Opfølgning: 'en opfølgning' }
const when = (iso: string) =>
  new Intl.DateTimeFormat('da-DK', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Copenhagen' })
    .format(new Date(iso))
    .replace(':', '.')

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const pub = Deno.env.get('VAPID_PUBLIC_KEY')
  const priv = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!pub || !priv) return json({ error: 'Push er ikke sat op endnu.', code: 'not_configured' }, 503)
  webpush.setVapidDetails('https://www.energizeme.dk', pub, priv)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth?.user) return json({ error: 'Log ind igen.' }, 401)
  const { data: me } = await admin.from('profiles').select('id, role, name').eq('id', auth.user.id).single()
  if (!me) return json({ error: 'Profilen findes ikke.' }, 403)

  const body = await req.json().catch(() => ({}))
  const table = body.table === 'bookings' ? 'bookings' : body.table === 'messages' ? 'messages' : null
  if (!table || typeof body.id !== 'string') return json({ error: 'Ugyldig forespørgsel.' }, 400)
  const { data: row } = await admin.from(table).select('id, client_id, data').eq('id', body.id).maybeSingle()
  if (!row) return json({ error: 'Findes ikke.' }, 404)
  // Kun parterne i samtalen må sende, og kun om noget nyt (ikke gamle beskeder igen og igen)
  if (me.role !== 'trainer' && row.client_id !== me.id) return json({ error: 'Ingen adgang.' }, 403)
  const d = row.data ?? {}
  const fresh = (iso: string) => Date.now() - new Date(iso).getTime() < 5 * 60_000
  if (table === 'messages' && (d.from !== me.role || !fresh(d.createdAt))) return json({ sent: 0 })

  // Modtager: kunden skriver til træneren, træneren til kunden
  let to: string[] = [row.client_id]
  if (me.role === 'client') {
    const { data: trainers } = await admin.from('profiles').select('id').eq('role', 'trainer')
    to = (trainers ?? []).map((t) => t.id)
  }
  const fromName = me.role === 'trainer' ? TRAINER : me.name || 'Kunde'
  const base = me.role === 'trainer' ? '/kunde' : `/admin/kunder/${row.client_id}`

  let title = fromName
  let text = ''
  let url = ''
  if (table === 'messages') {
    text = (d.text ?? '').trim() || (d.image ? 'Sendte et billede' : 'Ny besked')
    url = `${base}/beskeder`
  } else {
    const verb = d.status === 'aflyst' ? 'aflyst' : 'booket'
    const thing = what[d.kind] ?? 'en aftale'
    if (me.role === 'trainer') {
      title = d.status === 'aflyst' ? 'Aftale aflyst' : 'Ny aftale'
      text = `${TRAINER} har ${verb} ${thing} med dig ${when(d.start)}`
      url = '/kunde/book'
    } else {
      text = `Har ${verb} ${thing} ${when(d.start)}`
      url = `${base}/moder`
    }
  }
  if (text.length > 180) text = text.slice(0, 177) + '…'
  const payload = JSON.stringify({ title, body: text, url, tag: `${table}:${row.client_id}` })

  const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').in('user_id', to)
  let sent = 0
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 * 60 * 24, urgency: 'high' })
        sent++
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode
        // Enheden har slået notifikationer fra eller findes ikke længere
        if (code === 404 || code === 410) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        else console.error('push', code, (e as Error).message)
      }
    }),
  )
  return json({ sent })
})
