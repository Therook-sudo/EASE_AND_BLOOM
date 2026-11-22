/**
 * Links to photos, voice notes, books and avatars must be plain https links or
 * inline image/audio data. Anything else, such as `javascript:` or `http:`,
 * could run code or leak a member's IP address when she opens it.
 * An empty string is allowed so a photo can be removed. Plain http is allowed
 * only for localhost, so stored files work during local development.
 */
export const SAFE_MEDIA_URL =
  /^$|^http:\/\/localhost(:\d+)?\/[^\s"'<>]*$|^https:\/\/[^\s"'<>]+$|^data:(image|audio)\/[\w.+-]+(;[\w.+-]+=[\w.+-]+)*;base64,[A-Za-z0-9+/=]+$/i;

/** Uploaded files: https links only (plain http only for local development). */
export const SAFE_UPLOADED_URL = /^(https:\/\/[^\s"'<>]+|http:\/\/localhost(:\d+)?\/[^\s"'<>]*)$/i;

/** An inline image (sent when cloud upload is unavailable); stored separately on arrival. */
export const SAFE_INLINE_IMAGE = /^data:image\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/i;

export const SAFE_MEDIA_URL_MESSAGE =
  'Attachments must be an uploaded https link or an image/audio file.';
