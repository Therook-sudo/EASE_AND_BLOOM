import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BRAND_NAME } from '../common/brand';

interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends email through Resend (https://resend.com).
 * Needs RESEND_API_KEY and MAIL_FROM (e.g. "Ease & Bloom <hello@easeandbloom.org>").
 * Without a key, emails are not sent: in development the message is printed to the
 * API console so you can test; in production a warning is logged (never the contents).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  /** Why the last send failed, for the admin dashboard / test-email button. */
  private lastError: string | null = null;

  constructor(private readonly config: ConfigService) {}

  get isConfigured() {
    return Boolean(this.config.get<string>('RESEND_API_KEY'));
  }

  get lastSendError() {
    return this.lastError;
  }

  async send(message: MailMessage): Promise<boolean> {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    const from = this.config.get<string>('MAIL_FROM') || `${BRAND_NAME} <hello@easeandbloom.org>`;
    this.lastError = null;

    if (!apiKey) {
      this.lastError = 'RESEND_API_KEY is not set on the API server.';
      if (this.config.get<string>('NODE_ENV') === 'production') {
        this.logger.warn(`Email not sent ("${message.subject}"): RESEND_API_KEY is not set.`);
      } else {
        this.logger.log(`[DEV EMAIL] To: ${message.to}\nSubject: ${message.subject}\n${message.text}`);
      }
      return false;
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      });
      if (!res.ok) {
        // Resend explains the real reason (unverified domain, bad key, …) in the body.
        let detail = `Resend replied ${res.status}`;
        try {
          const body = (await res.json()) as { message?: string; error?: string };
          const reason = body?.message || body?.error;
          if (reason) detail += `: ${String(reason).slice(0, 300)}`;
        } catch {
          // keep the status-only message
        }
        this.lastError = detail;
        this.logger.error(`Email not sent ("${message.subject}"): ${detail}`);
        return false;
      }
      return true;
    } catch (err) {
      this.lastError = (err as Error).message;
      this.logger.error(`Email not sent ("${message.subject}"): ${(err as Error).message}`);
      return false;
    }
  }
}

export interface EmailFooter {
  /** Replaces the default "You're getting this because..." line. */
  note?: string;
  /** Extra footer links, e.g. Manage email preferences / Unsubscribe. */
  links?: Array<{ label: string; url: string }>;
}

/** Simple branded email layout. `body` must already be safe HTML. */
export function emailLayout(title: string, body: string, footer?: EmailFooter) {
  const note =
    footer?.note ||
    `You're getting this because of a request on your ${escapeHtml(BRAND_NAME)} account.`;
  const links = footer?.links?.length
    ? `<p style="font-size:12px;color:#9C918A;padding-top:6px">${footer.links
        .map(
          (link) =>
            `<a href="${link.url}" style="color:#E0399B;text-decoration:underline">${link.label}</a>`,
        )
        .join(' &middot; ')}</p>`
    : '';
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#FAF7F5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2C2623">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F5;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #EBE5DF;border-radius:20px;padding:32px">
        <tr><td style="font-size:20px;font-weight:700;color:#E0399B;padding-bottom:4px">${escapeHtml(BRAND_NAME)}</td></tr>
        <tr><td style="font-size:18px;font-weight:700;padding:16px 0 8px">${title}</td></tr>
        <tr><td style="font-size:14px;line-height:1.6;color:#4A403B">${body}</td></tr>
      </table>
      <p style="font-size:11px;color:#9C918A;padding-top:16px">${note}</p>
      ${links}
    </td></tr>
  </table>
</body></html>`;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
