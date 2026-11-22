/**
 * Links to photos, voice notes, books and avatars must be plain https links or
 * inline image/audio data. Anything else, such as `javascript:` or `http:`,
 * could run code or leak a member's IP address when she opens it.
 * An empty string is allowed so a photo can be removed.
 */
export const SAFE_MEDIA_URL =
  /^$|^https:\/\/[^\s"'<>]+$|^data:(image|audio)\/[\w.+-]+(;[\w.+-]+=[\w.+-]+)*;base64,[A-Za-z0-9+/=]+$/i;

/** Direct-message photos are always uploaded, so only https links are allowed. */
export const SAFE_UPLOADED_URL = /^https:\/\/[^\s"'<>]+$/i;

export const SAFE_MEDIA_URL_MESSAGE =
  'Attachments must be an uploaded https link or an image/audio file.';
