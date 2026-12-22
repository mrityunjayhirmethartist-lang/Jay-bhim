import { SqlDriver, WorkerEnv } from '../types';
import { dbQueueEmailJob } from '../db/neon';

export const OFFICIAL_DOMAIN = 'rudraatmamusicdistribution.online';
export const OFFICIAL_SENDER_NAME = 'RUDRAATMAA Music Distribution';
export const OFFICIAL_COMPANY_EMAIL = 'rudraatmaa@gmail.com';
export const OFFICIAL_SUPPORT_EMAIL = 'rudraatmaa@gmail.com';
export const OFFICIAL_SENDER_EMAIL = 'no-reply@rudraatmamusicdistribution.online';
export const OTP_EMAIL_SUBJECT = 'Your RUDRAATMAA Music Distribution Verification Code';
export const OTP_EXPIRY_MINUTES = 10;
export const OFFICIAL_LOGO_URL = 'https://rudraatmamusicdistribution.online/assets/aistudio/1797715536149_029539ef.png';

const DEFAULT_APPS_SCRIPT_TIMEOUT_MS = 15_000;

export interface ResolvedAppsScriptEmailConfig {
  configured: boolean;
  provider: 'google-apps-script' | 'unconfigured';
  transport: 'https-post';
  urlConfigured: boolean;
  validHttpsUrl: boolean;
  secretConfigured: boolean;
  url: string;
  secret: string;
  senderEmail: string;
  replyTo: string;
  timeoutMs: number;
  missingVars: string[];
  warnings: string[];
}

export interface SafeEmailDiagnostics {
  configured: boolean;
  provider: 'brevo' | 'google-apps-script' | 'unconfigured';
  transport: 'https-post';
  brevoConfigured: boolean;
  urlConfigured: boolean;
  validHttpsUrl: boolean;
  secretConfigured: boolean;
  senderEmail: string;
  replyTo: string;
  timeoutMs: number;
  missingVars: string[];
  warnings: string[];
}

export interface AppsScriptEmailResult {
  success: boolean;
  delivered: boolean;
  missingConfig?: boolean;
  error?: string;
  sender: string;
  senderAddress: string;
  latencyMs?: number;
}

function stripOuterQuotes(value?: string): string {
  return String(value || '')
    .trim()
    .replace(/^(['"])([\s\S]*)\1$/, '$2')
    .trim();
}

export function redactSensitiveText(text: string, url: string, secret: string): string {
  let sanitized = text || '';
  if (secret) sanitized = sanitized.split(secret).join('[REDACTED]');
  if (url) {
    sanitized = sanitized.split(url).join('[REDACTED_SCRIPT_URL]');
    try {
      const parsed = new URL(url);
      if (parsed.pathname && parsed.pathname !== '/') {
        sanitized = sanitized.split(parsed.pathname).join('[REDACTED_PATH]');
      }
      if (parsed.host) {
        sanitized = sanitized.split(parsed.host).join('[REDACTED_HOST]');
      }
    } catch {
      // Ignore parse errors
    }
  }
  return sanitized;
}

export function resolveAppsScriptEmailConfig(env: WorkerEnv): ResolvedAppsScriptEmailConfig {
  const warnings: string[] = [];
  const missingVars: string[] = [];
  const rawUrl = stripOuterQuotes(env.GOOGLE_SCRIPT_URL);
  const secret = stripOuterQuotes(env.GOOGLE_SCRIPT_SECRET);
  let validHttpsUrl = false;
  let normalizedUrl = '';

  if (!rawUrl) {
    missingVars.push('GOOGLE_SCRIPT_URL');
  } else {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:') {
        validHttpsUrl = true;
        normalizedUrl = parsed.toString();
      } else {
        warnings.push('GOOGLE_SCRIPT_URL must use the HTTPS protocol.');
        missingVars.push('GOOGLE_SCRIPT_URL (valid https:// URL)');
      }
    } catch {
      warnings.push('GOOGLE_SCRIPT_URL is not a valid URL.');
      missingVars.push('GOOGLE_SCRIPT_URL (valid https:// URL)');
    }
  }

  if (!secret) missingVars.push('GOOGLE_SCRIPT_SECRET');
  const configured = Boolean(validHttpsUrl && normalizedUrl && secret);

  return {
    configured,
    provider: configured ? 'google-apps-script' : 'unconfigured',
    transport: 'https-post',
    urlConfigured: Boolean(rawUrl),
    validHttpsUrl,
    secretConfigured: Boolean(secret),
    url: normalizedUrl,
    secret,
    senderEmail: OFFICIAL_SENDER_EMAIL,
    replyTo: OFFICIAL_COMPANY_EMAIL,
    timeoutMs: DEFAULT_APPS_SCRIPT_TIMEOUT_MS,
    missingVars,
    warnings
  };
}

export function getSafeEmailDiagnostics(env: WorkerEnv): SafeEmailDiagnostics {
  const brevoConfigured = Boolean(stripOuterQuotes(env.BREVO_API_KEY));
  const resolved = resolveAppsScriptEmailConfig(env);

  if (brevoConfigured) {
    return {
      configured: true,
      provider: 'brevo',
      transport: 'https-post',
      brevoConfigured: true,
      urlConfigured: resolved.urlConfigured,
      validHttpsUrl: resolved.validHttpsUrl,
      secretConfigured: resolved.secretConfigured,
      senderEmail: OFFICIAL_SENDER_EMAIL,
      replyTo: OFFICIAL_COMPANY_EMAIL,
      timeoutMs: DEFAULT_APPS_SCRIPT_TIMEOUT_MS,
      missingVars: [],
      warnings: []
    };
  }

  // If neither Brevo nor Google Apps Script URL is set, guide operator to BREVO_API_KEY.
  // If GOOGLE_SCRIPT_URL is set without GOOGLE_SCRIPT_SECRET, surface the missing secret.
  const missingVars = resolved.configured
    ? []
    : resolved.urlConfigured
      ? resolved.missingVars
      : ['BREVO_API_KEY'];

  return {
    configured: resolved.configured,
    provider: resolved.provider,
    transport: resolved.transport,
    brevoConfigured: false,
    urlConfigured: resolved.urlConfigured,
    validHttpsUrl: resolved.validHttpsUrl,
    secretConfigured: resolved.secretConfigured,
    senderEmail: resolved.configured ? resolved.senderEmail : OFFICIAL_SENDER_EMAIL,
    replyTo: OFFICIAL_COMPANY_EMAIL,
    timeoutMs: resolved.timeoutMs,
    missingVars,
    warnings: resolved.warnings
  };
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveOfficialWebsiteUrl(env: WorkerEnv): string {
  const url = (env.FRONTEND_URL || env.APP_URL || 'https://rudraatmamusicdistribution.online').trim().replace(/\/+$/, '');
  return url || 'https://rudraatmamusicdistribution.online';
}

export function buildOtpEmailTemplate(params: {
  otp: string;
  purpose: 'signup' | 'login' | 'reset';
  websiteUrl?: string;
  expiryMinutes?: number;
}): { subject: string; htmlBody: string; textBody: string } {
  const rawOtp = String(params.otp || '').trim();
  const cleanOtp = escapeHtml(rawOtp);
  const expiryMinutes = params.expiryMinutes ?? OTP_EXPIRY_MINUTES;
  const websiteUrl = params.websiteUrl || 'https://rudraatmamusicdistribution.online';

  const htmlBody = `<!doctype html>
<html lang="en">
<head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>${OTP_EMAIL_SUBJECT}</title></head>
<body style="margin:0;padding:0;background-color:#07070a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f8fafc;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#07070a;padding:32px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;background-color:#0d0d12;border:1px solid #8a6d1f;border-radius:16px;overflow:hidden;">
        <tr><td style="height:4px;background-color:#d4af37;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td align="center" style="padding:28px 32px 22px 32px;border-bottom:1px solid #262115;text-align:center;background-color:#0a0a0e;">
          <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto;">
            <tr>
              <td align="center" style="padding-bottom:12px;">
                <table role="presentation" align="center" cellspacing="0" cellpadding="0" border="0" style="margin:0 auto;background-color:#ffffff;border:2px solid #d4af37;border-radius:14px;">
                  <tr>
                    <td align="center" valign="middle" style="padding:6px;">
                      <img src="${OFFICIAL_LOGO_URL}" alt="RUDRAATMAA Music Distribution Logo" width="64" height="64" border="0" style="display:block;margin:0 auto;width:64px;height:64px;max-width:64px;border:0;outline:none;text-decoration:none;border-radius:10px;" />
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center">
                <div style="display:inline-block;padding:6px 16px;border:1px solid #8a6d1f;border-radius:999px;background-color:#15120a;color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;">
                  RUDRAATMAA Music Distribution
                </div>
              </td>
            </tr>
          </table>
        </td></tr>
        <tr><td style="padding:30px 32px 28px 32px;">
          <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#f8fafc;font-weight:600;">Hello,</p>
          <p style="margin:0 0 16px 0;font-size:18px;line-height:1.45;font-weight:700;color:#facc15;">Welcome to RUDRAATMAA Music Distribution!</p>
          <p style="margin:0 0 22px 0;font-size:15px;line-height:1.65;color:#e2e8f0;">
            Your One-Time Password (OTP) for verifying your email address and securely accessing your RUDRAATMAA Music Distribution account is:
          </p>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 26px 0;">
            <tr><td align="center" style="background-color:#131008;border:2px solid #d4af37;border-radius:12px;padding:24px 16px;">
              <div style="font-family:'Courier New',Courier,monospace;font-size:38px;line-height:1.15;font-weight:800;letter-spacing:10px;color:#facc15;margin:0;padding-left:10px;">${cleanOtp}</div>
            </td></tr>
          </table>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 24px 0;background-color:#111118;border:1px solid #2b2517;border-left:3px solid #d4af37;border-radius:8px;">
            <tr><td style="padding:18px 20px;">
              <p style="margin:0 0 10px 0;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:#facc15;">Security Information:</p>
              <ul style="margin:0;padding-left:18px;font-size:13.5px;line-height:1.7;color:#cbd5e1;">
                <li>This OTP is valid for ${expiryMinutes} minutes only.</li>
                <li>Do not share this verification code with anyone.</li>
                <li>RUDRAATMAA Music Distribution representatives will never ask you to disclose your OTP.</li>
                <li>If you did not request this verification code, please ignore this email.</li>
              </ul>
            </td></tr>
          </table>
          <div style="padding-top:18px;border-top:1px solid #262115;font-size:13.5px;line-height:1.7;color:#e2e8f0;">
            <p style="margin:0;">Best Regards,</p>
            <p style="margin:0;font-weight:700;color:#facc15;">RUDRAATMAA Music Distribution</p>
            <p style="margin:4px 0 0 0;color:#cbd5e1;">Official Website: <a href="${escapeHtml(websiteUrl)}" style="color:#facc15;text-decoration:none;">${escapeHtml(websiteUrl)}</a></p>
            <p style="margin:2px 0 0 0;color:#cbd5e1;">Support Email: <a href="mailto:${OFFICIAL_SUPPORT_EMAIL}" style="color:#facc15;text-decoration:none;">${OFFICIAL_SUPPORT_EMAIL}</a></p>
          </div>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const textBody = [
    'Hello,',
    '',
    'Welcome to RUDRAATMAA Music Distribution!',
    '',
    'Your One-Time Password (OTP) for verifying your email address and securely accessing your RUDRAATMAA Music Distribution account is:',
    '',
    rawOtp,
    '',
    `This OTP is valid for ${expiryMinutes} minutes only. Do not share it with anyone.`,
    '',
    'Best Regards,',
    'RUDRAATMAA Music Distribution',
    `Official Website: ${websiteUrl}`,
    `Support Email: ${OFFICIAL_SUPPORT_EMAIL}`
  ].join('\n');

  return { subject: OTP_EMAIL_SUBJECT, htmlBody, textBody };
}

export async function sendAppsScriptOtpEmail(
  env: WorkerEnv,
  params: {
    email: string;
    otp: string;
    purpose: 'signup' | 'login' | 'reset';
    timeoutMsOverride?: number;
  },
  fetcher: typeof fetch = fetch
): Promise<AppsScriptEmailResult> {
  const brevoApiKey = stripOuterQuotes(env.BREVO_API_KEY);
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanOtp = String(params.otp).trim();
  const websiteUrl = resolveOfficialWebsiteUrl(env);
  const emailTemplate = buildOtpEmailTemplate({ otp: cleanOtp, purpose: params.purpose, websiteUrl });
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${OFFICIAL_SENDER_EMAIL}>`;

  const controller = new AbortController();
  const timeoutMs = params.timeoutMsOverride ?? 15_000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startedAt = Date.now();

  // 1. Try Brevo Transactional Email API if BREVO_API_KEY is configured
  if (brevoApiKey) {
    try {
      const brevoRes = await fetcher('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'api-key': brevoApiKey
        },
        body: JSON.stringify({
          sender: { name: OFFICIAL_SENDER_NAME, email: OFFICIAL_SENDER_EMAIL },
          to: [{ email: normalizedEmail }],
          replyTo: { email: OFFICIAL_COMPANY_EMAIL, name: OFFICIAL_SENDER_NAME },
          subject: emailTemplate.subject,
          htmlContent: emailTemplate.htmlBody,
          textContent: emailTemplate.textBody
        }),
        signal: controller.signal
      });

      const latencyMs = Date.now() - startedAt;
      if (brevoRes.ok) {
        return {
          success: true,
          delivered: true,
          sender: senderDisplay,
          senderAddress: OFFICIAL_SENDER_EMAIL,
          latencyMs
        };
      }
      const rawErr = await brevoRes.text();
      return {
        success: false,
        delivered: false,
        error: `Brevo API error (HTTP ${brevoRes.status}): ${rawErr.slice(0, 200)}`,
        sender: senderDisplay,
        senderAddress: OFFICIAL_SENDER_EMAIL,
        latencyMs
      };
    } catch (err: any) {
      const latencyMs = Date.now() - startedAt;
      const isTimeout = err?.name === 'AbortError';
      return {
        success: false,
        delivered: false,
        error: isTimeout ? 'Brevo email delivery timed out.' : `Brevo error: ${err?.message || 'Network error'}`,
        sender: senderDisplay,
        senderAddress: OFFICIAL_SENDER_EMAIL,
        latencyMs
      };
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Fallback to Google Apps Script relay if configured
  const config = resolveAppsScriptEmailConfig(env);
  if (!config.configured) {
    clearTimeout(timer);
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: `Email delivery is not configured on the server (missing BREVO_API_KEY or GOOGLE_SCRIPT_URL).`,
      sender: senderDisplay,
      senderAddress: OFFICIAL_SENDER_EMAIL
    };
  }

  try {
    const response = await fetcher(config.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        otp: cleanOtp,
        type: 'otp',
        purpose: params.purpose,
        brandName: OFFICIAL_SENDER_NAME,
        expiresInMinutes: OTP_EXPIRY_MINUTES,
        websiteUrl,
        supportEmail: OFFICIAL_COMPANY_EMAIL,
        replyTo: OFFICIAL_COMPANY_EMAIL,
        subject: emailTemplate.subject,
        htmlBody: emailTemplate.htmlBody,
        html: emailTemplate.htmlBody,
        textBody: emailTemplate.textBody,
        message: emailTemplate.textBody
      }),
      signal: controller.signal
    });

    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = rawBody ? (JSON.parse(rawBody) as Record<string, unknown>) : null;
    } catch {
      parsed = null;
    }

    const ok = Boolean(response.ok && parsed && typeof parsed === 'object' && parsed.success === true);
    if (!ok) {
      const upstreamError =
        parsed && typeof parsed.error === 'string'
          ? redactSensitiveText(parsed.error, config.url, config.secret)
          : !response.ok
            ? `Email relay returned HTTP ${response.status}.`
            : 'Email relay did not return {"success":true}.';
      return {
        success: false,
        delivered: false,
        error: `Email delivery failed: ${upstreamError}`,
        sender: senderDisplay,
        senderAddress: config.senderEmail,
        latencyMs
      };
    }

    return {
      success: true,
      delivered: true,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const isTimeout = err?.name === 'AbortError';
    const rawReason = isTimeout ? 'Timed out' : err?.message || 'Network or relay error';
    return {
      success: false,
      delivered: false,
      error: isTimeout
        ? 'Email delivery timed out while contacting the mail relay. Please try again.'
        : `Email delivery failed: ${redactSensitiveText(String(rawReason), config.url, config.secret)}`,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function sendArtistNotificationEmail(
  env: WorkerEnv,
  sql: SqlDriver | null,
  params: {
    email: string;
    subject: string;
    title: string;
    body: string;
    purpose:
      | 'profile_submitted'
      | 'profile_resubmitted'
      | 'profile_approved'
      | 'profile_rejected'
      | 'profile_changes_requested'
      | 'promo_activated'
      | 'payout_update'
      | 'payment_successful'
      | 'payment_failed'
      | 'subscription_activated'
      | 'subscription_renewed'
      | 'subscription_expiring'
      | 'subscription_expired'
      | 'refund_processed';
  },
  fetcher: typeof fetch = fetch
): Promise<AppsScriptEmailResult> {
  const jobId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const normalizedEmail = params.email.trim().toLowerCase();
  const brevoApiKey = stripOuterQuotes(env.BREVO_API_KEY);
  const config = resolveAppsScriptEmailConfig(env);
  const senderAddress = brevoApiKey ? OFFICIAL_SENDER_EMAIL : config.senderEmail;
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${senderAddress}>`;
  const websiteUrl = resolveOfficialWebsiteUrl(env);

  if (sql) {
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: params.subject,
      purpose: params.purpose,
      payload: { title: params.title, bodyPreview: params.body.slice(0, 240) },
      status: 'QUEUED'
    }).catch(() => {});
  }

  const safeTitle = escapeHtml(params.title);
  const safeBody = escapeHtml(params.body).replace(/\r?\n/g, '<br />');
  const htmlBody = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /></head><body style="margin:0;padding:24px;background:#07070a;color:#f8fafc;font-family:sans-serif;"><div style="max-width:580px;margin:0 auto;background:#0d0d12;border:1px solid #8a6d1f;border-radius:14px;padding:24px;"><div style="text-align:center;margin-bottom:14px;"><img src="${OFFICIAL_LOGO_URL}" alt="RUDRAATMAA Music Distribution Logo" width="48" height="48" border="0" style="display:inline-block;width:48px;height:48px;background:#ffffff;padding:4px;border-radius:10px;border:1px solid #d4af37;" /></div><div style="color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;text-align:center;">RUDRAATMAA Music Distribution</div><h1 style="color:#fff;font-size:20px;">${safeTitle}</h1><div style="font-size:14px;line-height:1.6;color:#e2e8f0;">${safeBody}</div><hr style="border:none;border-top:1px solid #262115;margin:20px 0;" /><div style="font-size:12px;color:#94a3b8;">${escapeHtml(websiteUrl)} | ${OFFICIAL_SUPPORT_EMAIL}</div></div></body></html>`;
  const textBody = `${params.title}\n\n${params.body}\n\nRUDRAATMAA Music Distribution\nWebsite: ${websiteUrl}\nSupport: ${OFFICIAL_SUPPORT_EMAIL}`;

  if (brevoApiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DEFAULT_APPS_SCRIPT_TIMEOUT_MS);
    const startedAt = Date.now();
    try {
      const brevoRes = await fetcher('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'api-key': brevoApiKey
        },
        body: JSON.stringify({
          sender: { name: OFFICIAL_SENDER_NAME, email: OFFICIAL_SENDER_EMAIL },
          to: [{ email: normalizedEmail }],
          replyTo: { email: OFFICIAL_COMPANY_EMAIL, name: OFFICIAL_SENDER_NAME },
          subject: params.subject,
          htmlContent: htmlBody,
          textContent: textBody
        }),
        signal: controller.signal
      });
      const latencyMs = Date.now() - startedAt;
      const ok = brevoRes.ok;
      const errText = ok ? undefined : `Brevo API error (HTTP ${brevoRes.status})`;
      if (sql) {
        await dbQueueEmailJob(sql, {
          id: jobId,
          recipientEmail: normalizedEmail,
          subject: params.subject,
          purpose: params.purpose,
          payload: { title: params.title },
          status: ok ? 'SENT' : 'FAILED',
          lastError: errText
        }).catch(() => {});
      }
      return {
        success: ok,
        delivered: ok,
        error: errText,
        sender: senderDisplay,
        senderAddress,
        latencyMs
      };
    } catch (err: any) {
      const latencyMs = Date.now() - startedAt;
      const safeReason = String(err?.message || 'Brevo notification failed');
      if (sql) {
        await dbQueueEmailJob(sql, {
          id: jobId,
          recipientEmail: normalizedEmail,
          subject: params.subject,
          purpose: params.purpose,
          payload: { title: params.title },
          status: 'FAILED',
          lastError: safeReason
        }).catch(() => {});
      }
      return {
        success: false,
        delivered: false,
        error: safeReason,
        sender: senderDisplay,
        senderAddress,
        latencyMs
      };
    } finally {
      clearTimeout(timer);
    }
  }

  if (!config.configured) {
    const errText = `Email relay unconfigured (missing BREVO_API_KEY or ${config.missingVars.join(', ')}). Queued in email_queue.`;
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: 'FAILED',
        lastError: errText
      }).catch(() => {});
    }
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: errText,
      sender: senderDisplay,
      senderAddress: config.senderEmail
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetcher(config.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        subject: params.subject,
        title: params.title,
        message: params.body,
        htmlBody,
        textBody,
        supportEmail: OFFICIAL_SUPPORT_EMAIL,
        type: 'notification',
        purpose: params.purpose
      }),
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed: any = null;
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsed = null;
    }
    const ok = Boolean(response.ok && parsed && typeof parsed === 'object' && parsed.success === true);
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: ok ? 'SENT' : 'FAILED',
        lastError: ok ? undefined : `Relay status ${response.status}`
      }).catch(() => {});
    }
    return {
      success: ok,
      delivered: ok,
      error: ok ? undefined : `Notification email relay status ${response.status}`,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const safeReason = redactSensitiveText(String(err?.message || 'Relay request failed'), config.url, config.secret);
    if (sql) {
      await dbQueueEmailJob(sql, {
        id: jobId,
        recipientEmail: normalizedEmail,
        subject: params.subject,
        purpose: params.purpose,
        payload: { title: params.title },
        status: 'FAILED',
        lastError: safeReason
      }).catch(() => {});
    }
    return {
      success: false,
      delivered: false,
      error: safeReason,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}

export function buildPromotionalEmailTemplate(params: {
  subject: string;
  headline: string;
  preheader?: string;
  categoryLabel?: string;
  bodyText: string;
  ctaLabel?: string;
  ctaUrl?: string;
  recipientName?: string;
  unsubscribeUrl?: string;
  websiteUrl?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const websiteUrl = params.websiteUrl || 'https://rudraatmamusicdistribution.online';
  const safeSubject = escapeHtml(params.subject.trim() || 'RUDRAATMAA Music Distribution Update');
  const safeHeadline = escapeHtml(params.headline.trim() || params.subject.trim());
  const safeCategory = escapeHtml((params.categoryLabel || 'ANNOUNCEMENT & OFFERS').trim().toUpperCase());
  const greetingName = params.recipientName?.trim() ? `Hello ${escapeHtml(params.recipientName.trim())},` : 'Hello Artist,';
  const greetingPlain = params.recipientName?.trim() ? `Hello ${params.recipientName.trim()},` : 'Hello Artist,';

  const paragraphs = String(params.bodyText || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const htmlParagraphs = (paragraphs.length ? paragraphs : [String(params.bodyText || '')])
    .map((p) => `<p style="margin:0 0 16px 0;font-size:15px;line-height:1.68;color:#e2e8f0;">${escapeHtml(p).replace(/\r?\n/g, '<br />')}</p>`)
    .join('\n');

  const unsubUrl = params.unsubscribeUrl?.trim() || `${websiteUrl}/dashboard/profile`;
  const cleanCtaLabel = params.ctaLabel?.trim();
  const cleanCtaUrl = params.ctaUrl?.trim();
  const safeCtaUrl = cleanCtaUrl && /^https?:\/\//i.test(cleanCtaUrl) ? escapeHtml(cleanCtaUrl) : websiteUrl;
  const ctaHtml = cleanCtaLabel
    ? `<p style="margin:22px 0;"><a href="${safeCtaUrl}" style="display:inline-block;padding:12px 24px;background:#d4af37;color:#07070a;font-weight:700;text-decoration:none;border-radius:8px;">${escapeHtml(cleanCtaLabel)}</a></p>`
    : '';

  const htmlBody = `<!doctype html><html lang="en"><head><meta charset="UTF-8" /><title>${safeSubject}</title></head><body style="margin:0;padding:24px;background:#07070a;color:#f8fafc;font-family:sans-serif;"><div style="max-width:600px;margin:0 auto;background:#0d0d12;border:1px solid #8a6d1f;border-radius:14px;overflow:hidden;"><div style="padding:24px;border-bottom:1px solid #262115;"><div style="color:#facc15;font-size:11px;font-weight:700;letter-spacing:2px;">RUDRAATMAA MUSIC DISTRIBUTION · ${safeCategory}</div><h1 style="margin:10px 0 0 0;font-size:22px;color:#fff;">${safeHeadline}</h1></div><div style="padding:24px;"><p style="color:#facc15;font-weight:600;">${greetingName}</p>${htmlParagraphs}${ctaHtml}</div><div style="padding:16px 24px;background:#09090d;border-top:1px solid #262115;font-size:12px;color:#94a3b8;text-align:center;">Prefer not to receive promotional emails? <a href="${escapeHtml(unsubUrl)}" style="color:#facc15;">Unsubscribe here</a>.</div></div></body></html>`;

  const textBody = [
    'RUDRAATMAA Music Distribution',
    params.headline.trim(),
    '',
    greetingPlain,
    '',
    params.bodyText.trim(),
    ...(cleanCtaLabel ? ['', `${cleanCtaLabel}: ${cleanCtaUrl || websiteUrl}`] : []),
    '',
    `To unsubscribe from promotional updates, visit: ${unsubUrl}`
  ].join('\n');

  return { subject: params.subject.trim(), htmlBody, textBody };
}

export async function sendPromotionalEmail(
  env: WorkerEnv,
  sql: SqlDriver,
  params: {
    email: string;
    recipientName?: string;
    subject: string;
    headline: string;
    preheader?: string;
    categoryLabel?: string;
    bodyText: string;
    ctaLabel?: string;
    ctaUrl?: string;
    unsubscribeUrl?: string;
    campaignId: string;
  },
  fetcher: typeof fetch = fetch
): Promise<AppsScriptEmailResult> {
  const jobId = `promo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const normalizedEmail = params.email.trim().toLowerCase();
  const config = resolveAppsScriptEmailConfig(env);
  const senderDisplay = `"${OFFICIAL_SENDER_NAME}" <${config.senderEmail}>`;
  const rendered = buildPromotionalEmailTemplate({
    ...params,
    websiteUrl: resolveOfficialWebsiteUrl(env)
  });

  await dbQueueEmailJob(sql, {
    id: jobId,
    recipientEmail: normalizedEmail,
    subject: rendered.subject,
    purpose: 'promotional_campaign',
    payload: { campaignId: params.campaignId, headline: params.headline },
    status: 'QUEUED'
  }).catch(() => {});

  if (!config.configured) {
    const errText = `Email relay unconfigured (missing: ${config.missingVars.join(', ')}).`;
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: 'promotional_campaign',
      payload: { campaignId: params.campaignId },
      status: 'FAILED',
      lastError: errText
    }).catch(() => {});
    return {
      success: false,
      delivered: false,
      missingConfig: true,
      error: errText,
      sender: senderDisplay,
      senderAddress: config.senderEmail
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.timeoutMs);
  const startedAt = Date.now();
  try {
    const response = await fetcher(config.url, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        secret: config.secret,
        email: normalizedEmail,
        subject: rendered.subject,
        title: params.headline,
        message: rendered.textBody,
        htmlBody: rendered.htmlBody,
        textBody: rendered.textBody,
        supportEmail: OFFICIAL_COMPANY_EMAIL,
        replyTo: OFFICIAL_COMPANY_EMAIL,
        type: 'promotional',
        purpose: 'promotional_campaign',
        campaignId: params.campaignId
      }),
      signal: controller.signal
    });
    const latencyMs = Date.now() - startedAt;
    const rawBody = await response.text();
    let parsed: any = null;
    try {
      parsed = rawBody ? JSON.parse(rawBody) : null;
    } catch {
      parsed = null;
    }
    const ok = Boolean(response.ok && parsed && typeof parsed === 'object' && parsed.success === true);
    const errorMsg = ok
      ? undefined
      : typeof parsed?.error === 'string'
        ? redactSensitiveText(parsed.error, config.url, config.secret)
        : `Relay status ${response.status}`;

    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: 'promotional_campaign',
      payload: { campaignId: params.campaignId },
      status: ok ? 'SENT' : 'FAILED',
      lastError: errorMsg
    }).catch(() => {});

    return {
      success: ok,
      delivered: ok,
      error: errorMsg,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const safeReason = redactSensitiveText(String(err?.message || 'Relay request failed'), config.url, config.secret);
    await dbQueueEmailJob(sql, {
      id: jobId,
      recipientEmail: normalizedEmail,
      subject: rendered.subject,
      purpose: 'promotional_campaign',
      payload: { campaignId: params.campaignId },
      status: 'FAILED',
      lastError: safeReason
    }).catch(() => {});
    return {
      success: false,
      delivered: false,
      error: safeReason,
      sender: senderDisplay,
      senderAddress: config.senderEmail,
      latencyMs
    };
  } finally {
    clearTimeout(timer);
  }
}
