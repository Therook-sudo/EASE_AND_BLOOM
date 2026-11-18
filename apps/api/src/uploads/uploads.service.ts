import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

@Injectable()
export class UploadsService {
  private readonly logger = new Logger(UploadsService.name);
  private s3Client: S3Client | null = null;
  private bucketName: string = '';
  private publicDomain: string = '';

  constructor(private readonly configService: ConfigService) {
    this.initClient();
  }

  private initClient() {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY');
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME') || '';
    this.publicDomain = this.configService.get<string>('R2_PUBLIC_DOMAIN') || '';

    if (accountId && accessKeyId && secretAccessKey && this.bucketName) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.logger.log(` Cloudflare R2 Client initialized for bucket: ${this.bucketName}`);
    } else {
      this.logger.warn('Cloudflare R2 credentials not fully set. Media fallback is active.');
    }
  }

  /** The address prefix files are served from, so a public URL can be turned back into its storage key. */
  private publicPrefix(): string | null {
    if (this.publicDomain) {
      const clean = this.publicDomain.replace(/\/+$/, '');
      return `${clean.startsWith('http') ? clean : `https://${clean}`}/`;
    }
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    return accountId && this.bucketName ? `https://${accountId}.r2.cloudflarestorage.com/${this.bucketName}/` : null;
  }

  /** Delete uploaded files (photos) by their public addresses. Skips anything that isn't ours. Never throws. */
  async deleteByUrls(urls: (string | null | undefined)[]) {
    if (!this.s3Client) this.initClient();
    const prefix = this.publicPrefix();
    if (!this.s3Client || !this.bucketName || !prefix) return 0;
    let deleted = 0;
    for (const url of urls) {
      if (!url || !url.startsWith(prefix)) continue;
      const key = decodeURIComponent(url.slice(prefix.length).split('?')[0]);
      if (!key || key.includes('..')) continue;
      try {
        await this.s3Client.send(new DeleteObjectCommand({ Bucket: this.bucketName, Key: key }));
        deleted++;
      } catch (err) {
        this.logger.warn(`Could not delete stored file: ${(err as Error).message}`);
      }
    }
    return deleted;
  }

  isConfigured(): boolean {
    return this.s3Client !== null && Boolean(this.bucketName);
  }

  async getPresignedUploadUrl(filename: string, contentType: string, folder = 'posts') {
    // Re-check client in case environment variables were loaded or updated
    if (!this.s3Client) {
      this.initClient();
    }

    // Books (book club): PDF / EPUB / MOBI only. Small guardrail on both ends.
    const BOOK_EXTENSIONS = ['pdf', 'epub', 'mobi', 'azw3'];
    const requestedExt = filename.split('.').pop()?.toLowerCase() || '';
    if (folder === 'books') {
      if (!BOOK_EXTENSIONS.includes(requestedExt)) {
        throw new BadRequestException('Books must be a PDF or EPUB file.');
      }
    }

    if (!this.s3Client || !this.bucketName) {
      return {
        isConfigured: false,
        uploadUrl: null,
        publicUrl: null,
        key: null,
      };
    }

    const cleanFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '') || 'posts';
    const ext = filename.split('.').pop()?.toLowerCase() || (contentType.includes('audio') ? 'webm' : 'jpg');
    const key = `${cleanFolder}/${Date.now()}-${randomUUID()}.${ext}`;

    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: key,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 300 });

    let publicUrl = '';
    if (this.publicDomain) {
      const cleanDomain = this.publicDomain.replace(/\/+$/, '');
      const prefix = cleanDomain.startsWith('http') ? cleanDomain : `https://${cleanDomain}`;
      publicUrl = `${prefix}/${key}`;
    } else {
      const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
      publicUrl = `https://${accountId}.r2.cloudflarestorage.com/${this.bucketName}/${key}`;
    }

    return {
      isConfigured: true,
      uploadUrl,
      publicUrl,
      key,
    };
  }
}
