// Starter betaling hos Stripe for den kunde, der er logget ind.
// action: "checkout" (abonnement eller én måned), "portal" (skift kort, opsig, kvitteringer)
// og "cancel" (stopper et abonnement, før en kunde slettes).
// Kræver hemmeligheden STRIPE_SECRET_KEY i Supabase (Edge Functions → Secrets).
import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'

const SITE = Deno.env.get('SITE_URL') ?? 'https://www.energizeme.dk'
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const key = Deno.env.get('STRIPE_SECRET_KEY')
  if (!key) return json({ error: 'Betaling er ikke sat op endnu.' }, 503)
  const stripe = new Stripe(key)
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data: auth } = await admin.auth.getUser(token)
  if (!auth?.user) return json({ error: 'Log ind igen.' }, 401)
  const { data: me } = await admin.from('profiles').select('id, role, name, email').eq('id', auth.user.id).single()
  if (!me) return json({ error: 'Profilen findes ikke.' }, 403)

  const body = await req.json().catch(() => ({}))
  const now = new Date().toISOString()

  try {
    if (body.action === 'checkout') {
      if (me.role !== 'client') return json({ error: 'Kun kunder kan betale.' }, 403)
      const { data: cfg } = await admin.from('app_config').select('data').eq('id', 'pricing').maybeSingle()
      const pricing = cfg?.data ?? { paymentsEnabled: false, packages: [] }
      if (!pricing.paymentsEnabled) return json({ error: 'Betaling er ikke slået til.' }, 400)
      const pkg = (pricing.packages ?? []).find((p: any) => p.id === body.packageId && p.active && p.price > 0)
      if (!pkg) return json({ error: 'Pakken findes ikke længere.' }, 400)

      // En pakke sat til engangsbetaling kan ikke købes som abonnement
      const once = pkg.billing === 'once'
      const recurring = !once && body.mode !== 'once'
      const { data: sub } = await admin.from('subscriptions').select('*').eq('client_id', me.id).maybeSingle()
      if (recurring && sub?.mode === 'subscription' && ['active', 'trialing', 'past_due', 'unpaid'].includes(sub.status))
        return json({ error: 'Du har allerede et abonnement.' }, 400)

      let customer: string | null = sub?.stripe_customer_id ?? null
      if (!customer) {
        const c = await stripe.customers.create({ email: me.email, name: me.name, metadata: { client_id: me.id } })
        customer = c.id
        await admin.from('subscriptions').upsert({ client_id: me.id, status: sub?.status ?? 'none', stripe_customer_id: customer, updated_at: now })
      }

      const amount = Math.round(Number(pkg.price) * 100)
      const weeks = once && Number(pkg.weeks) > 0 ? String(Math.round(Number(pkg.weeks))) : ''
      const meta = { client_id: me.id, package_id: pkg.id, package_name: pkg.name, amount: String(amount), ...(weeks ? { weeks } : {}) }
      const session = await stripe.checkout.sessions.create({
        mode: recurring ? 'subscription' : 'payment',
        customer,
        client_reference_id: me.id,
        locale: 'da',
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: 'dkk',
              unit_amount: amount,
              product_data: { name: recurring || once ? pkg.name : `${pkg.name}, 1 måned` },
              ...(recurring ? { recurring: { interval: 'month' as const } } : {}),
            },
          },
        ],
        metadata: meta,
        ...(recurring ? { subscription_data: { metadata: meta } } : { payment_intent_data: { metadata: meta } }),
        success_url: `${SITE}/kunde/betaling?status=ok`,
        cancel_url: `${SITE}/kunde/betaling`,
      })
      return json({ url: session.url })
    }

    if (body.action === 'portal') {
      const { data: sub } = await admin.from('subscriptions').select('stripe_customer_id').eq('client_id', me.id).maybeSingle()
      if (!sub?.stripe_customer_id) return json({ error: 'Du har ingen betalinger endnu.' }, 400)
      const s = await stripe.billingPortal.sessions.create({ customer: sub.stripe_customer_id, return_url: `${SITE}/kunde/betaling` })
      return json({ url: s.url })
    }

    if (body.action === 'cancel') {
      // Træneren kan stoppe enhver kundes abonnement, kunden kun sit eget (bruges, når profilen slettes)
      const target = me.role === 'trainer' ? body.clientId : me.id
      const { data: sub } = await admin.from('subscriptions').select('*').eq('client_id', target).maybeSingle()
      if (sub?.stripe_subscription_id && sub.status !== 'canceled') await stripe.subscriptions.cancel(sub.stripe_subscription_id)
      if (sub) await admin.from('subscriptions').update({ status: 'canceled', updated_at: now }).eq('client_id', target)
      return json({ ok: true })
    }

    return json({ error: 'Ukendt handling.' }, 400)
  } catch (e) {
    console.error(e)
    return json({ error: 'Stripe svarede med en fejl. Prøv igen om lidt.' }, 502)
  }
})
