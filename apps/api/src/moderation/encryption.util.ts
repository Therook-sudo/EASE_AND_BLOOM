import * as crypto from 'crypto';
import { crisisEncryptionKey, LEGACY_CRISIS_KEYS } from '../common/secrets';

const ALGORITHM = 'aes-256-cbc';

const toKey = (secret: string) => crypto.createHash('sha256').update(secret).digest(); // 32-byte key

/** Resolved on first use so startup checks run before any key is read. */
let currentKey: Buffer | null = null;
let readKeys: Buffer[] | null = null;

function keys() {
  if (!currentKey || !readKeys) {
    currentKey = toKey(crisisEncryptionKey());
    // Older records may have been encrypted with an old built-in key; keep them readable
    readKeys = [currentKey, ...LEGACY_CRISIS_KEYS.map(toKey)];
  }
  return { currentKey, readKeys };
}

export function encryptText(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, keys().currentKey, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return `${iv.toString('hex')}:${encrypted}`;
}

export function decryptText(encryptedText: string): string {
  const parts = encryptedText.split(':');
  if (parts.length !== 2) return encryptedText;
  const iv = Buffer.from(parts[0], 'hex');
  for (const key of keys().readKeys) {
    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
      let decrypted = decipher.update(parts[1], 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      // A wrong key can occasionally pass the padding check and give gibberish
      if (decrypted.includes('�')) continue;
      return decrypted;
    } catch {
      // Wrong key for this record: try the next one
    }
  }
  return '[Encrypted Record Protected]';
}
