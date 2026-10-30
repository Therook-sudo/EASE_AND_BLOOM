import { apiRequest } from './api';

export interface PresignedUrlResponse {
  isConfigured: boolean;
  uploadUrl: string | null;
  publicUrl: string | null;
  key: string | null;
}

/**
 * Uploads a File or Blob directly to Cloudflare R2 via presigned URL.
 * If Cloudflare R2 is not yet configured, gracefully falls back to base64 data URL.
 */
export async function uploadMediaAsset(
  fileOrBlob: File | Blob,
  folder: 'posts' | 'audio' | 'avatars' = 'posts',
  filename?: string
): Promise<string> {
  const name =
    filename ||
    (fileOrBlob instanceof File ? fileOrBlob.name : `recording-${Date.now()}.webm`);
  const contentType =
    fileOrBlob.type || (folder === 'audio' ? 'audio/webm' : 'image/jpeg');

  try {
    // 1. Request presigned upload URL from backend
    const res = await apiRequest<PresignedUrlResponse>('/uploads/presigned-url', {
      method: 'POST',
      body: JSON.stringify({
        filename: name,
        contentType,
        folder,
      }),
    });

    // 2. If R2 is active, PUT the binary directly to Cloudflare R2
    if (res.isConfigured && res.uploadUrl && res.publicUrl) {
      const uploadRes = await fetch(res.uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': contentType,
        },
        body: fileOrBlob,
      });

      if (uploadRes.ok) {
        return res.publicUrl;
      }
      console.warn('R2 direct upload status:', uploadRes.status);
    }
  } catch (err) {
    console.warn('R2 upload skipped or unavailable, using fallback:', err);
  }

  // Graceful fallback: return base64 Data URL
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(fileOrBlob);
  });
}
