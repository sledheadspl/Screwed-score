import type { NextApiRequest, NextApiResponse } from 'next'
import { createHash } from 'crypto'
import { createServiceClient } from '@/lib/supabase'

import { stripe } from '@/lib/stripe'
import { clientIp } from '@/lib/rate-limit'

// Max 10 checkout attempts per IP per hour
const CHECKOUT_LIMIT = 10
const CHECKOUT_WINDOW_MS = 60 * 60 * 1000

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  // CSRF: reject requests from other origins
  const allowedOrigin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.screwedscore.com'
  const requestOrigin = req.headers.origin as string | undefined
  const allowedOrigins = [
    allowedOrigin,
    allowedOrigin.replace('https://', 'https://www.'),
    allowedOrigin.replace('https://www.', 'https://'),
  ]
  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  // Rate limit by IP
  const ip = clientIp(req.headers)
  const ipHash = createHash('sha256').update(`checkout:${ip}`).digest('hex')

  try {
    const supabase = createServiceClient()
    const { data } = await supabase
      .from('rate_limits')
      .select('request_count, window_start')
      .eq('ip_hash', ipHash)
      .maybeSingle()

    if (data) {
      const windowAge = Date.now() - new Date(data.window_start).getTime()
      if (windowAge < CHECKOUT_WINDOW_MS && data.request_count >= CHECKOUT_LIMIT) {
        return res.status(429).json({ error: 'Too many requests. Try again later.' })
      }
    }

    const now = new Date().toISOString()
    const windowExpired = !data || Date.now() - new Date(data.window_start).getTime() >= CHECKOUT_WINDOW_MS
    await supabase.from('rate_limits').upsert(
      {
        ip_hash:        ipHash,
        request_count: windowExpired ? 1 : (data!.request_count + 1),
        window_start:   windowExpired ? now : data!.window_start,
        updated_at:     now,
      },
      { onConflict: 'ip_hash' }
    )
  } catch { /* non-fatal — don't block checkout on DB error */ }

  try {
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL ??
      (req.headers.origin as string | undefined) ??
      'https://www.screwedscore.com'

    // plan: 'monthly' | 'yearly' → Pro subscription; absent → one-time 30-day pass
    const plan = req.body?.plan === 'monthly' || req.body?.plan === 'yearly' ? req.body.plan : null
    const subscriptionPrice = plan === 'monthly'
      ? process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY
      : process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_YEARLY

    const session = plan
      ? await stripe.checkout.sessions.create({
          mode: 'subscription',
          line_items: [{ price: subscriptionPrice!, quantity: 1 }],
          metadata: { plan, kind: 'pro' },
          // Shown under the Subscribe button so the renewal terms are clear before payment.
          custom_text: {
            submit: {
              message: 'Your plan renews automatically at the price shown until you cancel. Cancel any time by emailing support@screwedscore.com; you keep Pro until the end of the period you paid for.',
            },
          },
          success_url: `${origin}/paid?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url:  `${origin}/`,
          allow_promotion_codes: true,
        })
      : await stripe.checkout.sessions.create({
          mode: 'payment',
          line_items: [{ price: process.env.GSS_STRIPE_PRICE_ID!, quantity: 1 }],
          metadata: { kind: 'pro' },
          success_url: `${origin}/paid?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url:  `${origin}/`,
          allow_promotion_codes: true,
          customer_creation:     'always',
        })

    return res.status(200).json({ url: session.url })
  } catch (err) {
    console.error('[checkout]', err)
    return res.status(500).json({ error: 'Failed to create checkout session' })
  }
}
