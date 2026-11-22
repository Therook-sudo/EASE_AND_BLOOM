/**
 * Server secrets, read in one place.
 *
 * Earlier versions fell back to hard-coded values when JWT_SECRET or
 * CRISIS_ENCRYPTION_KEY was missing. Anyone who had seen the code could then
 * sign tokens for any account or read crisis disclosures. In production the API
 * now refuses to start without real secrets; in development a clearly
 * labelled local-only value is used.
 */

/** Values that were once in the code. Never accepted as real secrets. */
const LEGACY_JWT_SECRETS = ['ease-and-bloom-super-secret-key-2026'];

/**
 * Old built-in crisis keys. Only used to *read* records that were encrypted
 * with them before a real key was set; nothing new is ever encrypted with them.
 */
export const LEGACY_CRISIS_KEYS = [
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  'ease-and-bloom-crisis-secret-key-32b',
];

const MIN_SECRET_LENGTH = 32;
const DEV_JWT_SECRET = 'local-development-only-jwt-secret-not-for-production';
const DEV_CRISIS_KEY = 'local-development-only-crisis-key-not-for-production';

const isProduction = () => process.env.NODE_ENV === 'production';

function problemWith(name: string, value: string, legacy: string[]): string | null {
  if (!value) return `${name} is not set.`;
  if (legacy.includes(value)) return `${name} is an old built-in value that is in the code. Generate a new one.`;
  if (value.length < MIN_SECRET_LENGTH) return `${name} must be at least ${MIN_SECRET_LENGTH} characters.`;
  return null;
}

/** The key that signs and checks sign-in tokens. */
export function jwtSecret(): string {
  const value = (process.env.JWT_SECRET || '').trim();
  if (!problemWith('JWT_SECRET', value, LEGACY_JWT_SECRETS)) return value;
  if (isProduction()) {
    // assertProductionSecrets() stops startup before this can be reached
    throw new Error('JWT_SECRET is missing or unsafe.');
  }
  return value && !LEGACY_JWT_SECRETS.includes(value) ? value : DEV_JWT_SECRET;
}

/** The key new crisis records are encrypted with. */
export function crisisEncryptionKey(): string {
  const value = (process.env.CRISIS_ENCRYPTION_KEY || '').trim();
  if (!problemWith('CRISIS_ENCRYPTION_KEY', value, LEGACY_CRISIS_KEYS)) return value;
  if (isProduction()) {
    throw new Error('CRISIS_ENCRYPTION_KEY is missing or unsafe.');
  }
  return value && !LEGACY_CRISIS_KEYS.includes(value) ? value : DEV_CRISIS_KEY;
}

/**
 * Called first thing at startup. In production, stop with a clear message
 * rather than run with secrets anyone could know.
 */
export function assertProductionSecrets() {
  if (!isProduction()) return;
  const problems = [
    problemWith('JWT_SECRET', (process.env.JWT_SECRET || '').trim(), LEGACY_JWT_SECRETS),
    problemWith('CRISIS_ENCRYPTION_KEY', (process.env.CRISIS_ENCRYPTION_KEY || '').trim(), LEGACY_CRISIS_KEYS),
  ].filter(Boolean);
  if (problems.length) {
    throw new Error(
      `Refusing to start with unsafe secrets:\n- ${problems.join('\n- ')}\n` +
        'Set them in the server .env (generate each with: openssl rand -hex 32), then restart.',
    );
  }
}
