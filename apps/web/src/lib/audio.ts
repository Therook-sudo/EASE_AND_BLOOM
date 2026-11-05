/**
 * Voice-note recording helpers.
 *
 * Root cause of "I posted a voice note nobody can hear":
 * recordings were hard-coded to `audio/webm`, but iOS Safari's MediaRecorder
 * actually produces MP4/AAC audio. Labelling an MP4 blob as `audio/webm`
 * (and naming the uploaded file `.webm`) makes every browser fail to decode it.
 *
 * These helpers pick a mime type the current browser truly supports and derive
 * the correct file extension so uploads are playable everywhere.
 */

export function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const candidates = ['audio/webm', 'audio/mp4', 'audio/ogg'];
  for (const candidate of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    } catch {
      continue;
    }
  }
  return undefined;
}

export function audioExtension(mime: string | undefined): string {
  if (!mime) return 'webm';
  const clean = mime.split(';')[0].trim(); // e.g. "audio/mp4;codecs=mp4a.40.2"
  if (clean.includes('webm')) return 'webm';
  if (clean.includes('mp4')) return 'm4a';
  if (clean.includes('ogg')) return 'ogg';
  if (clean.includes('aac')) return 'aac';
  return 'webm';
}

/** True when a media URL points at an audio file we should render as a voice note. */
export function isAudioMediaUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith('data:audio')) return true;
  return /\.(webm|mp3|m4a|mp4|ogg|wav|aac)($|\?)/i.test(url);
}

/** Build the final blob for an awaited recording, preserving the true mime type. */
export function buildRecordingBlob(
  chunks: Blob[],
  recorder: MediaRecorder | null,
): Blob {
  const mimeType = recorder?.mimeType || pickAudioMimeType() || 'audio/webm';
  return new Blob(chunks, { type: mimeType });
}
