import { ConfigService } from '@nestjs/config';

/**
 * Public web app URL used inside emailed links (preferences, unsubscribe, ...).
 * `APP_PUBLIC_URL` wins, then `APP_URL`. Links must always point at the app,
 * never the marketing site, so an `APP_URL` set to the apex domain is fixed.
 */
export function appPublicUrl(config: ConfigService): string {
  const configured = (
    config.get<string>('APP_PUBLIC_URL') ||
    config.get<string>('APP_URL') ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  if (!configured) return 'https://app.easeandbloom.org';

  try {
    const url = new URL(configured);
    if (url.hostname === 'easeandbloom.org' || url.hostname === 'www.easeandbloom.org') {
      url.hostname = 'app.easeandbloom.org';
      return url.toString().replace(/\/+$/, '');
    }
  } catch {
    return 'https://app.easeandbloom.org';
  }

  return configured;
}
