import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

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

  constructor(private readonly config: ConfigService) {}

  get isConfigured() {
    return Boolean(this.config.get<string>('RESEND_API_KEY'));
  }

  async send(message: MailMessage): Promise<boolean> {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    const from = this.config.get<string>('MAIL_FROM') || 'Ease & Bloom <hello@easeandbloom.org>';

    if (!apiKey) {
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
        this.logger.error(`Email not sent ("${message.subject}"): Resend replied ${res.status}`);
        return false;
      }
      return true;
    } catch (err) {
      this.logger.error(`Email not sent ("${message.subject}"): ${(err as Error).message}`);
      return false;
    }
  }
}

/** Simple branded email layout. `body` must already be safe HTML. */
export function emailLayout(title: string, body: string) {
  return `<!doctype html>
<html><body style="margin:0;padding:0;background:#FAF7F5;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2C2623">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FAF7F5;padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #EBE5DF;border-radius:20px;padding:32px">
        <tr><td style="font-size:20px;font-weight:700;color:#E0399B;padding-bottom:4px">Ease &amp; Bloom</td></tr>
        <tr><td style="font-size:18px;font-weight:700;padding:16px 0 8px">${title}</td></tr>
        <tr><td style="font-size:14px;line-height:1.6;color:#4A403B">${body}</td></tr>
      </table>
      <p style="font-size:11px;color:#9C918A;padding-top:16px">You're getting this because of a request on your Ease &amp; Bloom account.</p>
    </td></tr>
  </table>
</body></html>`;
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
