// Stripe kalder denne funktion, når en betaling lykkes eller et abonnement ændrer sig.
// Den skriver status i tabellen subscriptions, som appen læser.
// Kræver STRIPE_SECRET_KEY og STRIPE_WEBHOOK_SECRET. "Verify JWT" skal være slået fra.
import Stripe from 'npm:stripe@17.7.0'
import { createClient } from 'npm:@supabase/supabase-js@2.49.4'

const key = Deno.env.get('STRIPE_SECRET_KEY')
const stripe = key ? new Stripe(key) : null
const crypto = Stripe.createSubtleCryptoProvider()
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function saveSubscription(sub: Stripe.Subscription) {
  const clientId = sub.metadata?.client_id
  if (!clientId) return
  const item: any = sub.items?.data?.[0]
  const end = item?.current_period_end ?? (sub as any).current_period_end
  await admin.from('subscriptions').upsert({
    client_id: clientId,
    status: sub.status,
    mode: 'subscription',
    package_id: sub.metadata.package_id ?? null,
    package_name: sub.metadata.package_name ?? null,
    amount: item?.price?.unit_amount ?? null,
    current_period_end: end ? new Date(end * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    stripe_customer_id: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
    stripe_subscription_id: sub.id,
    updated_at: new Date().toISOString(),
  })
}

Deno.serve(async (req) => {
  if (!stripe) return new Response('Betaling er ikke sat op', { status: 503 })
  const sig = req.headers.get('Stripe-Signature')
  const raw = await req.text()
  let event: Stripe.Event
  try {
    event = await stripe!.webhooks.constructEventAsync(raw, sig ?? '', Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '', undefined, crypto)
  } catch (e) {
    console.error('Ugyldig signatur', e)
    return new Response('Ugyldig signatur', { status: 400 })
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const s = event.data.object as Stripe.Checkout.Session
        const m = s.metadata ?? {}
        if (s.mode === 'subscription' && s.subscription) {
          await saveSubscription(await stripe!.subscriptions.retrieve(String(s.subscription)))
        } else if (s.mode === 'payment' && s.payment_status === 'paid' && m.client_id) {
          // Én måned: læg en måned til den nuværende periode, hvis den ikke er udløbet
          const { data: cur } = await admin.from('subscriptions').select('status, mode, current_period_end').eq('client_id', m.client_id).maybeSingle()
          const curEnd = cur?.current_period_end ? new Date(cur.current_period_end) : null
          const start = cur?.status === 'paid' && curEnd && curEnd > new Date() ? curEnd : new Date()
          const end = new Date(start)
          // Et forløb med fast længde (fx 8 uger), ellers én måned
          const weeks = Number(m.weeks) || 0
          if (weeks > 0) end.setDate(end.getDate() + weeks * 7)
          else end.setMonth(end.getMonth() + 1)
          // Et aktivt abonnement skal ikke overskrives af en enkelt betaling
          if (cur?.mode === 'subscription' && ['active', 'trialing'].includes(cur.status)) break
          await admin.from('subscriptions').upsert({
            client_id: m.client_id,
            status: 'paid',
            mode: 'payment',
            package_id: m.package_id ?? null,
            package_name: m.package_name ?? null,
            amount: Number(m.amount) || s.amount_total,
            current_period_end: end.toISOString(),
            cancel_at_period_end: true,
            stripe_customer_id: typeof s.customer === 'string' ? s.customer : s.customer?.id ?? null,
            updated_at: new Date().toISOString(),
          })
        }
        break
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await saveSubscription(event.data.object as Stripe.Subscription)
        break
    }
  } catch (e) {
    console.error(e)
    return new Response('Fejl', { status: 500 })
  }
  return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } })
})
