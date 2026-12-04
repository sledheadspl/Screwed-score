import { Resend } from 'resend'
import { QF_LESSONS, QF_BUNDLES, qfLessonsFor, qfDownloadPath, qfProductName } from '@/lib/quick-fix'
import { paidDownloadUrl } from '@/lib/paid-downloads'

// Lazily initialized so missing key only throws at send-time, not build-time
let _resend: Resend | null = null
function getResend(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY!)
  return _resend
}

// ── Product registry ──────────────────────────────────────────────────────────
// `defaultPath` names the deliverable file in private/downloads/; buyers get it
// through /api/download (see lib/paid-downloads.ts), which checks the Stripe
// session is paid. To deliver from elsewhere instead (e.g. Gumroad or a signed
// S3 link), set the corresponding PRODUCT_LINK_* env var.
export const PRODUCT_CATALOG: Record<string, {
  name: string
  tagline: string
  deliveryEnvKey: string
  defaultPath: string
  accentColor: string
  /** Multi-file products (Quick-Fix bundles): one download link per file. */
  files?: { label: string; path: string }[]
}> = {
  'creator-os': {
    name: 'Creator OS Bundle',
    tagline: 'Your complete operating system for digital creators.',
    deliveryEnvKey: 'PRODUCT_LINK_CREATOR_OS',
    defaultPath: '/downloads/creator-os-bundle.html',
    accentColor: '#00E5FF',
  },
  'content-pipeline': {
    name: 'Content Pipeline Pro',
    tagline: 'End-to-end content automation — built in Make/Zapier.',
    deliveryEnvKey: 'PRODUCT_LINK_CONTENT_PIPELINE',
    defaultPath: '/downloads/content-pipeline-pro.html',
    accentColor: '#00E5FF',
  },
  'brand-deal': {
    name: 'Brand Deal Negotiation Pack',
    tagline: '12 proven email scripts and contract templates.',
    deliveryEnvKey: 'PRODUCT_LINK_BRAND_DEAL',
    defaultPath: '/downloads/brand-deal-negotiation-pack.html',
    accentColor: '#00E5FF',
  },
  'revenue-dashboard': {
    name: 'Revenue Dashboard Kit',
    tagline: 'Your custom Google Sheets + Notion income dashboard.',
    deliveryEnvKey: 'PRODUCT_LINK_REVENUE_DASHBOARD',
    defaultPath: '/downloads/revenue-dashboard-kit.html',
    accentColor: '#30d158',
  },
  'social-assets': {
    name: 'Social Media Asset Pack',
    tagline: '200+ premium Canva templates across every platform.',
    deliveryEnvKey: 'PRODUCT_LINK_SOCIAL_ASSETS',
    defaultPath: '/downloads/social-media-asset-pack.html',
    accentColor: '#00E5FF',
  },
  'launch-sequence': {
    name: 'Launch Sequence Playbook',
    tagline: 'Step-by-step digital product launch system.',
    deliveryEnvKey: 'PRODUCT_LINK_LAUNCH_SEQUENCE',
    defaultPath: '/downloads/launch-sequence-playbook.html',
    accentColor: '#ffd60a',
  },
  'ai-prompt-vault': {
    name: 'AI Prompt Vault for Creators',
    tagline: '500+ battle-tested AI prompts, organized by use case.',
    deliveryEnvKey: 'PRODUCT_LINK_AI_PROMPT_VAULT',
    defaultPath: '/downloads/ai-prompt-vault.html',
    accentColor: '#a78bfa',
  },
  'youtube-accelerator': {
    name: 'YouTube Growth Accelerator',
    tagline: 'The full system to grow your channel from any starting point.',
    deliveryEnvKey: 'PRODUCT_LINK_YOUTUBE_ACCELERATOR',
    defaultPath: '/downloads/youtube-growth-accelerator.html',
    accentColor: '#ff4444',
  },
  'email-list-builder': {
    name: 'Email List Builder System',
    tagline: 'Lead magnets, opt-in copy, and 14 emails that convert.',
    deliveryEnvKey: 'PRODUCT_LINK_EMAIL_LIST_BUILDER',
    defaultPath: '/downloads/email-list-builder.html',
    accentColor: '#00E5FF',
  },
  'viral-content-formula': {
    name: 'Viral Content Formula',
    tagline: 'The repeatable framework behind content that spreads.',
    deliveryEnvKey: 'PRODUCT_LINK_VIRAL_CONTENT_FORMULA',
    defaultPath: '/downloads/viral-content-formula.html',
    accentColor: '#ff6b35',
  },
  'freelance-rate-kit': {
    name: 'Freelance Rate Masterclass Kit',
    tagline: 'Price your work confidently and negotiate like a pro.',
    deliveryEnvKey: 'PRODUCT_LINK_FREELANCE_RATE_KIT',
    defaultPath: '/downloads/freelance-rate-kit.html',
    accentColor: '#30d158',
  },
  'personal-brand-kit': {
    name: 'Personal Brand Positioning Kit',
    tagline: 'Build a brand so sharp it sells itself.',
    deliveryEnvKey: 'PRODUCT_LINK_PERSONAL_BRAND_KIT',
    defaultPath: '/downloads/personal-brand-positioning-kit.html',
    accentColor: '#00E5FF',
  },
  'creator-legal-toolkit': {
    name: 'Creator Legal Toolkit',
    tagline: '7 contract templates that protect your business and IP.',
    deliveryEnvKey: 'PRODUCT_LINK_CREATOR_LEGAL_TOOLKIT',
    defaultPath: '/downloads/creator-legal-toolkit.html',
    accentColor: '#ffd60a',
  },
  'passive-income-blueprint': {
    name: 'Passive Income Blueprint',
    tagline: '7 income streams, fully mapped. Start building tomorrow.',
    deliveryEnvKey: 'PRODUCT_LINK_PASSIVE_INCOME_BLUEPRINT',
    defaultPath: '/downloads/passive-income-blueprint.html',
    accentColor: '#30d158',
  },
  'video-script-formula': {
    name: 'Video Script & Hook Formula',
    tagline: '50 hook templates and the structure behind high-retention video.',
    deliveryEnvKey: 'PRODUCT_LINK_VIDEO_SCRIPT_FORMULA',
    defaultPath: '/downloads/video-script-formula.html',
    accentColor: '#00E5FF',
  },
  'course-creator-kit': {
    name: 'Digital Course Creator Kit',
    tagline: 'Everything you need to build, launch, and sell a $500+ course.',
    deliveryEnvKey: 'PRODUCT_LINK_COURSE_CREATOR_KIT',
    defaultPath: '/downloads/course-creator-kit.html',
    accentColor: '#ffd60a',
  },

  // ── ScrewedScore Academy ────────────────────────────────────────────────
  'academy-estimate-mastery': {
    name: 'Repair Estimate Mastery',
    tagline: 'Read, question, and negotiate any auto repair estimate.',
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_ESTIMATE_MASTERY',
    defaultPath: '/downloads/academy-estimate-mastery.html',
    accentColor: '#ffd60a',
  },
  'academy-check-engine': {
    name: 'Check Engine Light: Complete Diagnostic Course',
    tagline: 'Diagnose your own check engine light the way a shop does.',
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_CHECK_ENGINE',
    defaultPath: '/downloads/academy-check-engine.html',
    accentColor: '#ffd60a',
  },
  'academy-noise-diagnosis': {
    name: 'Car Noise Diagnosis: Complete Course',
    tagline: "Train your ear system by system and stop guessing at what's making that sound.",
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_NOISE_DIAGNOSIS',
    defaultPath: '/downloads/academy-noise-diagnosis.html',
    accentColor: '#ffd60a',
  },
  'academy-dodge-ram-climate': {
    name: 'Dodge RAM Dual Zone Climate Control: Diagnosis and Repair',
    tagline: 'Bench test, clean and verify a 2006-2007 Dodge RAM climate control head unit.',
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_DODGE_RAM_CLIMATE',
    defaultPath: '/downloads/academy-dodge-ram-climate.html',
    accentColor: '#ffd60a',
  },
  'academy-fight-back': {
    name: 'Fight Back: Complete Dispute & Consumer Protection Course',
    tagline: 'A full system for disputing bad bills, bad charges, and bad service.',
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_FIGHT_BACK',
    defaultPath: '/downloads/academy-fight-back.html',
    accentColor: '#ffd60a',
  },
  'academy-bundle': {
    name: 'ScrewedScore Academy — Complete Bundle',
    tagline: 'All four courses, 28 modules total — one price.',
    deliveryEnvKey: 'PRODUCT_LINK_ACADEMY_BUNDLE',
    defaultPath: '/downloads/academy-bundle.html',
    accentColor: '#ffd60a',
  },

  // ── Quick-Fix Series 1 (see lib/quick-fix.ts) ───────────────────────────
  ...Object.fromEntries([...QF_LESSONS, ...QF_BUNDLES].map(p => {
    const lessons = qfLessonsFor(p.id)
    const isBundle = lessons.length > 1
    return [p.id, {
      name: qfProductName(p.id)!,
      tagline: isBundle
        ? `${lessons.length} step-by-step guides, each with a printable checklist.`
        : 'Step-by-step guide with a printable checklist.',
      deliveryEnvKey: `PRODUCT_LINK_${p.id.toUpperCase().replace(/-/g, '_')}`,
      defaultPath: qfDownloadPath(lessons[0]),
      accentColor: '#ff7a1a',
      files: lessons.map(l => ({ label: `#${l.num} ${l.title}`, path: qfDownloadPath(l) })),
    }]
  })),
}

// Paid files are served by /api/download, which checks the Stripe session
// is paid, so every link carries this purchase's session id.
function buildDownloadUrl(envKey: string, defaultPath: string, sessionId: string): string {
  const override = process.env[envKey]
  if (override && override.startsWith('http')) return override
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.screwedscore.com').replace(/\/+$/, '')
  return paidDownloadUrl(defaultPath, sessionId, origin)
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function buildEmailHtml(opts: {
  productName: string
  tagline: string
  downloadUrl: string
  accentColor: string
  customerEmail: string
  links?: { label: string; url: string }[]
}): string {
  const { productName, tagline, downloadUrl, accentColor, links } = opts

  const downloadBlock = links && links.length > 1
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
${links.map(l => `                    <tr><td style="padding:0 0 8px;">
                      <a href="${l.url}" style="display:block;padding:12px 16px;border-radius:10px;background:${accentColor}14;border:1px solid ${accentColor}44;font-size:14px;font-weight:700;color:${accentColor};text-decoration:none;">${esc(l.label)} →</a>
                    </td></tr>`).join('\n')}
                  </table>`
    : `<table cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
                    <tr>
                      <td style="border-radius:12px;background:linear-gradient(135deg,${accentColor}22,${accentColor}08);border:1px solid ${accentColor}44;">
                        <a href="${downloadUrl}" style="display:inline-block;padding:14px 28px;font-size:14px;font-weight:700;color:${accentColor};text-decoration:none;letter-spacing:0.02em;">
                          Download Your Product →
                        </a>
                      </td>
                    </tr>
                  </table>`

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your download is ready — ${productName}</title>
</head>
<body style="margin:0;padding:0;background-color:#080808;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#080808;min-height:100vh;">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">

          <!-- Logo -->
          <tr>
            <td style="padding-bottom:40px;text-align:center;">
              <span style="font-size:20px;font-weight:900;color:#f2f2f2;letter-spacing:-0.02em;">Get</span><span style="font-size:20px;font-weight:900;background:linear-gradient(135deg,#ff6b60,#ff3b30);-webkit-background-clip:text;-webkit-text-fill-color:transparent;letter-spacing:-0.02em;">Screwed</span><span style="font-size:20px;font-weight:900;color:#f2f2f2;letter-spacing:-0.02em;">Score</span>
              <div style="margin-top:6px;font-size:11px;font-weight:600;color:rgba(242,242,242,0.3);letter-spacing:0.12em;text-transform:uppercase;">Productivity Digital Media</div>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:rgba(15,15,15,0.8);border:1px solid rgba(255,255,255,0.06);border-radius:20px;overflow:hidden;">

              <!-- Top accent bar -->
              <tr>
                <td style="height:3px;background:linear-gradient(90deg,${accentColor}00,${accentColor},${accentColor}00);"></td>
              </tr>

              <!-- Body -->
              <tr>
                <td style="padding:40px 36px;">

                  <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:rgba(0,229,255,0.6);letter-spacing:0.2em;text-transform:uppercase;">Purchase Confirmed</p>
                  <h1 style="margin:0 0 8px;font-size:28px;font-weight:900;color:#f2f2f2;letter-spacing:-0.03em;line-height:1.1;">${productName}</h1>
                  <p style="margin:0 0 32px;font-size:15px;color:rgba(242,242,242,0.5);line-height:1.5;">${tagline}</p>

                  <!-- Download button(s) -->
                  ${downloadBlock}

                  <!-- Info box -->
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                    <tr>
                      <td style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:16px 20px;">
                        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:rgba(242,242,242,0.6);">Access Instructions</p>
                        <p style="margin:0;font-size:13px;color:rgba(242,242,242,0.4);line-height:1.6;">
                          Click the download button above to access your product. The link is tied to your purchase and does not expire. Bookmark it for future reference.
                        </p>
                      </td>
                    </tr>
                  </table>

                  <p style="margin:0;font-size:12px;color:rgba(242,242,242,0.25);line-height:1.6;">
                    Questions? Reply to this email — we respond within 24 hours.<br />
                    REMbyDesign · <a href="https://www.screwedscore.com" style="color:rgba(242,242,242,0.35);text-decoration:none;">screwedscore.com</a>
                  </p>

                </td>
              </tr>

            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:24px 0 0;text-align:center;">
              <p style="margin:0;font-size:11px;color:rgba(242,242,242,0.2);">
                © ${new Date().getFullYear()} REMbyDesign. You received this because you purchased ${productName}.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

export async function sendClipPilotLicenseEmail(opts: {
  toEmail: string
  licenseKey: string
  tier: 'pro' | 'unlimited'
}): Promise<{ ok: boolean; error?: string }> {
  const { toEmail, licenseKey, tier } = opts
  const tierLabel = tier === 'unlimited' ? 'Unlimited' : 'Pro'
  const fromAddress = process.env.RESEND_FROM_EMAIL ?? 'products@screwedscore.com'

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your ClipPilot ${tierLabel} License Key</title>
</head>
<body style="margin:0;padding:0;background-color:#080808;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;-webkit-font-smoothing:antialiased;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#080808;min-height:100vh;">
    <tr>
      <td align="center" style="padding:48px 16px;">
        <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
          <tr>
            <td style="padding-bottom:40px;text-align:center;">
              <span style="font-size:20px;font-weight:900;color:#f2f2f2;letter-spacing:-0.02em;">Clip</span><span style="font-size:20px;font-weight:900;background:linear-gradient(135deg,#67e8f9,#00E5FF);-webkit-background-clip:text;-webkit-text-fill-color:transparent;letter-spacing:-0.02em;">Pilot</span>
              <div style="margin-top:6px;font-size:11px;font-weight:600;color:rgba(242,242,242,0.3);letter-spacing:0.12em;text-transform:uppercase;">by REMbyDesign</div>
            </td>
          </tr>
          <tr>
            <td style="background:rgba(15,15,15,0.8);border:1px solid rgba(255,255,255,0.06);border-radius:20px;overflow:hidden;">
              <tr><td style="height:3px;background:linear-gradient(90deg,#00E5FF00,#00E5FF,#00E5FF00);"></td></tr>
              <tr>
                <td style="padding:40px 36px;">
                  <p style="margin:0 0 8px;font-size:11px;font-weight:700;color:rgba(0,229,255,0.6);letter-spacing:0.2em;text-transform:uppercase;">Purchase Confirmed</p>
                  <h1 style="margin:0 0 8px;font-size:28px;font-weight:900;color:#f2f2f2;letter-spacing:-0.03em;line-height:1.1;">ClipPilot ${tierLabel}</h1>
                  <p style="margin:0 0 32px;font-size:15px;color:rgba(242,242,242,0.5);line-height:1.5;">Your license key is ready. Activate it in the ClipPilot app under Settings → License.</p>
                  <table cellpadding="0" cellspacing="0" style="margin-bottom:32px;width:100%;">
                    <tr>
                      <td style="border-radius:12px;background:rgba(0,229,255,0.06);border:1px solid rgba(0,229,255,0.2);padding:20px 24px;text-align:center;">
                        <p style="margin:0 0 6px;font-size:11px;font-weight:700;color:rgba(0,229,255,0.5);letter-spacing:0.2em;text-transform:uppercase;">Your License Key</p>
                        <p style="margin:0;font-size:22px;font-weight:900;color:#00E5FF;letter-spacing:0.08em;font-family:monospace;">${licenseKey}</p>
                      </td>
                    </tr>
                  </table>
                  <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                    <tr>
                      <td style="background:rgba(0,0,0,0.3);border:1px solid rgba(255,255,255,0.05);border-radius:12px;padding:16px 20px;">
                        <p style="margin:0 0 8px;font-size:12px;font-weight:700;color:rgba(242,242,242,0.6);">How to activate</p>
                        <p style="margin:0;font-size:13px;color:rgba(242,242,242,0.4);line-height:1.6;">
                          1. Open ClipPilot on your Windows PC<br/>
                          2. Go to Settings → License<br/>
                          3. Paste your license key and click Activate<br/>
                          4. Your ${tierLabel} features unlock immediately
                        </p>
                      </td>
                    </tr>
                  </table>
                  <p style="margin:0;font-size:12px;color:rgba(242,242,242,0.25);line-height:1.6;">
                    Questions? Reply to this email — we respond within 24 hours.<br/>
                    REMbyDesign · <a href="https://www.screwedscore.com/clippilot" style="color:rgba(242,242,242,0.35);text-decoration:none;">screwedscore.com/clippilot</a>
                  </p>
                </td>
              </tr>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 0 0;text-align:center;">
              <p style="margin:0;font-size:11px;color:rgba(242,242,242,0.2);">
                © ${new Date().getFullYear()} REMbyDesign. You received this because you purchased ClipPilot ${tierLabel}.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`

  try {
    const { error } = await getResend().emails.send({
      from: `ClipPilot <${fromAddress}>`,
      to: toEmail,
      subject: `Your ClipPilot ${tierLabel} license key`,
      html,
    })
    if (error) {
      console.error('[clippilot-license-email] Resend error:', error)
      return { ok: false, error: error.message }
    }
    console.log(`[clippilot-license-email] Sent ${tier} key to ${toEmail}`)
    return { ok: true }
  } catch (err) {
    console.error('[clippilot-license-email] Unexpected error:', err)
    return { ok: false, error: String(err) }
  }
}

export async function sendProductDeliveryEmail(opts: {
  toEmail: string
  productId: string
  stripeSessionId: string
}): Promise<{ ok: boolean; error?: string }> {
  const { toEmail, productId, stripeSessionId } = opts
  const product = PRODUCT_CATALOG[productId]

  if (!product) {
    return { ok: false, error: `Unknown product_id: ${productId}` }
  }

  const downloadUrl = buildDownloadUrl(product.deliveryEnvKey, product.defaultPath, stripeSessionId)
  const origin = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.screwedscore.com').replace(/\/+$/, '')
  const links = product.files?.map(f => ({ label: f.label, url: paidDownloadUrl(f.path, stripeSessionId, origin) }))

  const fromAddress = process.env.RESEND_FROM_EMAIL ?? 'products@screwedscore.com'

  try {
    const { error } = await getResend().emails.send({
      from: `REMbyDesign <${fromAddress}>`,
      to: toEmail,
      subject: `Your download is ready — ${product.name}`,
      html: buildEmailHtml({
        productName: product.name,
        tagline: product.tagline,
        downloadUrl,
        accentColor: product.accentColor,
        customerEmail: toEmail,
        links,
      }),
    })

    if (error) {
      console.error('[product-delivery] Resend error:', error)
      return { ok: false, error: error.message }
    }

    console.log(`[product-delivery] Delivered ${productId} to ${toEmail}`)
    return { ok: true }
  } catch (err) {
    console.error('[product-delivery] Unexpected error:', err)
    return { ok: false, error: String(err) }
  }
}
