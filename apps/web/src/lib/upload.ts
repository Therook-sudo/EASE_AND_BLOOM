import { apiRequest } from './api';

export interface PresignedUrlResponse {
  isConfigured: boolean;
  uploadUrl: string | null;
  publicUrl: string | null;
  key: string | null;
}

/**
 * Resizes an image file/blob to a max dimension to ensure fast uploading and avoid memory spikes.
 */
async function compressImageIfNeeded(fileOrBlob: File | Blob, maxDimension = 1280, quality = 0.85): Promise<Blob> {
  if (!fileOrBlob.type.startsWith('image/') || fileOrBlob.type === 'image/gif' || fileOrBlob.type === 'image/svg+xml') {
    return fileOrBlob;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(fileOrBlob);

    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(fileOrBlob);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          resolve(blob || fileOrBlob);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(fileOrBlob);
    };

    img.src = url;
  });
}

/**
 * Uploads a File or Blob directly to Cloudflare R2 via presigned URL.
 * If Cloudflare R2 is not yet configured, gracefully falls back to base64 data URL.
 */
export async function uploadMediaAsset(
  fileOrBlob: File | Blob,
  folder: 'posts' | 'audio' | 'avatars' | 'books' | 'messages' = 'posts',
  filename?: string
): Promise<string> {
  const processedBlob = folder !== 'audio' && fileOrBlob.type.startsWith('image/')
    ? await compressImageIfNeeded(fileOrBlob)
    : fileOrBlob;

  const name =
    filename ||
    (fileOrBlob instanceof File ? fileOrBlob.name : `recording-${Date.now()}.webm`);
  const contentType =
    processedBlob.type ||
    (folder === 'audio'
      ? 'audio/webm'
      : folder === 'books'
        ? name.toLowerCase().endsWith('.pdf')
          ? 'application/pdf'
          : 'application/epub+zip'
        : 'image/jpeg');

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
        body: processedBlob,
      });

      if (uploadRes.ok) {
        return res.publicUrl;
      }
      console.warn('R2 direct upload status:', uploadRes.status);
    }
  } catch (err) {
    console.warn('R2 upload skipped or unavailable, using fallback:', err);
  }

  // Books are far too large to inline as a data URL; ask her to retry instead.
  if (folder === 'books') {
    throw new Error('Book uploads are temporarily unavailable. Please try again in a moment.');
  }

  // Graceful fallback: return base64 Data URL
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(processedBlob);
  });
}
