import type { NextApiRequest, NextApiResponse } from 'next'

import { stripe } from '@/lib/stripe'
import { QF_LESSONS, QF_BUNDLES, QF_SAFETY_CONSENT, isQuickFixProduct, qfLessonsFor } from '@/lib/quick-fix'

const PRODUCT_MAP: Record<string, { priceId: string; subscription: boolean }> = {
  'creator-os':               { priceId: 'price_1TOCoPEKDzEsz6UjwGJfStP0', subscription: false },
  'content-pipeline':         { priceId: 'price_1TOCoPEKDzEsz6UjyjjqslgM', subscription: false },
  'brand-deal':               { priceId: 'price_1TOCoQEKDzEsz6UjCwjF7npU', subscription: false },
  'revenue-dashboard':        { priceId: 'price_1TOCoQEKDzEsz6Ujg4av6mRw', subscription: false },
  'social-assets':            { priceId: 'price_1TOCoQEKDzEsz6UjcEbRYf3b', subscription: false },
  'launch-sequence':          { priceId: 'price_1TOCoREKDzEsz6UjrAcmJA2v', subscription: false },
  'ai-prompt-vault':          { priceId: 'price_1TOCoREKDzEsz6UjDalV71xd', subscription: false },
  'youtube-accelerator':      { priceId: 'price_1TOCoSEKDzEsz6UjL9tGbd1T', subscription: false },
  'email-list-builder':       { priceId: 'price_1TOCoSEKDzEsz6UjVp4vnUM5', subscription: false },
  'viral-content-formula':    { priceId: 'price_1TOCoSEKDzEsz6Uj1w97GFhv', subscription: false },
  'freelance-rate-kit':       { priceId: 'price_1TOCoTEKDzEsz6Uj5gIq3lgf', subscription: false },
  'personal-brand-kit':       { priceId: 'price_1TOCoTEKDzEsz6UjvoEhzN0q', subscription: false },
  'creator-legal-toolkit':    { priceId: 'price_1TOCoUEKDzEsz6UjOkmgJNNw', subscription: false },
  'passive-income-blueprint': { priceId: 'price_1TOCoUEKDzEsz6UjBOSOMZkf', subscription: false },
  'video-script-formula':     { priceId: 'price_1TOCoVEKDzEsz6UjyODbDSd8', subscription: false },
  'course-creator-kit':       { priceId: 'price_1TOCoVEKDzEsz6UjzLb1zUmV', subscription: false },
  'clippilot-pro':            { priceId: 'price_1TOCoVEKDzEsz6UjRjrNbCKL', subscription: true  },
  'clippilot-pro-yearly':     { priceId: 'price_1TOCoWEKDzEsz6UjLJ68g3IZ', subscription: true  },
  'clippilot-unlimited':      { priceId: 'price_1TOCoWEKDzEsz6UjbPga14BI', subscription: true  },
  'clippilot-unlimited-yearly': { priceId: 'price_1TOCoXEKDzEsz6UjYMmOx1Qv', subscription: true },

  // ── ScrewedScore Academy ────────────────────────────────────────────────
  // Live prices in the "Screwed Score" Stripe account (acct_1TOBfIEKDzEsz6Uj).
  'academy-estimate-mastery': { priceId: 'price_1UfSF0EKDzEsz6UjWnQGur1x', subscription: false }, // $39
  'academy-check-engine':     { priceId: 'price_1UfSF5EKDzEsz6UjQbLtOOmV', subscription: false }, // $39
  'academy-noise-diagnosis':  { priceId: 'price_1UfSF7EKDzEsz6UjRDHwu4Kl', subscription: false }, // $29
  'academy-fight-back':       { priceId: 'price_1UfSF9EKDzEsz6UjuBARdmhx', subscription: false }, // $39
  'academy-bundle':           { priceId: 'price_1UfSFAEKDzEsz6UjOh8x9Ags', subscription: false }, // $106
  'academy-dodge-ram-climate': { priceId: 'price_REPLACE_ACADEMY_DODGE_RAM_CLIMATE', subscription: false }, // $9.99

  // ── Quick-Fix Series 1 (live prices live in lib/quick-fix.ts) ───────────
  ...Object.fromEntries(
    // Only guides with a live Stripe price are sellable.
    [...QF_LESSONS, ...QF_BUNDLES].filter(p => p.priceId).map(p => [p.id, { priceId: p.priceId, subscription: false }]),
  ),
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.screwedscore.com'

  const requestOrigin = req.headers.origin as string | undefined
  const allowedOrigins = [
    origin,
    origin.replace('https://', 'https://www.'),
    origin.replace('https://www.', 'https://'),
  ]
  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    return res.status(403).json({ error: 'Forbidden' })
  }

  const { product_id } = req.body as { product_id?: string }
  const entry = product_id ? PRODUCT_MAP[product_id] : null
  if (!entry) return res.status(400).json({ error: 'Invalid product_id' })
  if (entry.priceId.startsWith('price_REPLACE')) {
    return res.status(503).json({ error: 'This product is not on sale yet' })
  }

  const isClipPilot = product_id!.startsWith('clippilot')
  const isQuickFix = isQuickFixProduct(product_id!)
  // The safety acknowledgement only applies to hands-on repair guides.
  const needsSafetyConsent = isQuickFix &&
    qfLessonsFor(product_id!).some(l => l.category === 'car' || l.category === 'home')
  const isAcademy = product_id!.startsWith('academy-') || isQuickFix

  try {
    const session = await stripe.checkout.sessions.create({
      mode: entry.subscription ? 'subscription' : 'payment',
      line_items: [{ price: entry.priceId, quantity: 1 }],
      metadata: { product_id: product_id! },
      success_url: isClipPilot
        ? `${origin}/clippilot/success?product=${product_id}&session_id={CHECKOUT_SESSION_ID}`
        : isAcademy
        ? `${origin}/academy/success?product=${product_id}&session_id={CHECKOUT_SESSION_ID}`
        : `${origin}/productivity/success?product=${product_id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: isClipPilot
        ? `${origin}/clippilot#pricing`
        : isQuickFix
        ? `${origin}/academy#quick-fix`
        : isAcademy ? `${origin}/academy` : `${origin}/productivity`,
      allow_promotion_codes: true,
      customer_creation: entry.subscription ? undefined : 'always',
      // Quick-Fix guides: Stripe Tax. Repair guides also need a safety
      // acknowledgement: Stripe Checkout's only required checkbox is the
      // terms-of-service consent, so its label is replaced with the notice.
      ...(isQuickFix && { automatic_tax: { enabled: true } }),
      ...(needsSafetyConsent && {
        consent_collection: { terms_of_service: 'required' as const },
        custom_text: { terms_of_service_acceptance: { message: QF_SAFETY_CONSENT } },
      }),
    })

    return res.status(200).json({ url: session.url })
  } catch (err: unknown) {
    console.error('[product-checkout]', err instanceof Error ? err.message : String(err))
    return res.status(500).json({ error: 'Failed to create checkout session' })
  }
}
