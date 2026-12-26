// Videokald inde i appen via Daily (daily.co).
// Giver den, der er logget ind, adgang til kundens eget private rum. En kunde kan kun komme ind i sit
// eget rum, og kun når træneren har ringet op. Træneren kan komme ind i alle kunders rum. Rummet oprettes første gang.
// Kræver hemmeligheden DAILY_API_KEY i Supabase (Edge Functions → Secrets).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const API = 'https://api.daily.co/v1'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const key = Deno.env.get('DAILY_API_KEY')
  if (!key) return json({ error: 'Videokald er ikke sat op endnu.', code: 'not_configured' }, 503)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth?.user) return json({ error: 'Log ind igen.' }, 401)
  const { data: me } = await admin.from('profiles').select('id, role, name').eq('id', auth.user.id).single()
  if (!me) return json({ error: 'Profilen findes ikke.' }, 403)

  const body = await req.json().catch(() => ({}))
  const clientId: string = me.role === 'trainer' ? String(body.clientId ?? '') : me.id
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) return json({ error: 'Kunden findes ikke.' }, 400)
  if (me.role === 'trainer') {
    const { data: c } = await admin.from('profiles').select('id').eq('id', clientId).eq('role', 'client').maybeSingle()
    if (!c) return json({ error: 'Kunden findes ikke.' }, 404)
  }

  // Kun træneren kan ringe op. Kunden kan først komme ind, når træneren har startet et kald (samme to timer som openCall i appen).
  if (me.role !== 'trainer') {
    const { data: calls } = await admin
      .from('messages')
      .select('id')
      .eq('client_id', clientId)
      .eq('data->>from', 'trainer')
      .like('data->>text', '%har startet et videokald%')
      .gte('data->>createdAt', new Date(Date.now() - 2 * 3600000).toISOString())
      .limit(1)
    if (!calls?.length) return json({ error: 'Videokaldet er ikke startet endnu. Din træner ringer til dig.' }, 403)
  }

  const daily = (path: string, init?: RequestInit) =>
    fetch(API + path, { ...init, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } })

  try {
    const name = `em-${clientId}`
    let res = await daily(`/rooms/${name}`)
    if (res.status === 404) {
      res = await daily('/rooms', {
        method: 'POST',
        body: JSON.stringify({ name, privacy: 'private', properties: { lang: 'da', enable_prejoin_ui: true, enable_chat: false, max_participants: 4 } }),
      })
    }
    if (!res.ok) throw new Error(`room ${res.status} ${await res.text()}`)
    const room = await res.json()

    const exp = Math.floor(Date.now() / 1000) + 3 * 60 * 60
    const t = await daily('/meeting-tokens', {
      method: 'POST',
      body: JSON.stringify({ properties: { room_name: name, user_name: me.name || (me.role === 'trainer' ? 'Træner' : 'Kunde'), user_id: me.id, is_owner: me.role === 'trainer', exp, lang: 'da' } }),
    })
    if (!t.ok) throw new Error(`token ${t.status} ${await t.text()}`)
    const { token: meetingToken } = await t.json()
    return json({ url: room.url, token: meetingToken })
  } catch (e) {
    console.error(e)
    return json({ error: 'Videokaldet kunne ikke startes. Prøv igen.' }, 502)
  }
})
