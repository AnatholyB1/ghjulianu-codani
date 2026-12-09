/** Admin upload policy (pure, shared by the server action and the tests). */

/** Buckets the admin UI uploads to; anything else is refused (the bucket name comes from the browser). */
export const UPLOAD_BUCKETS = ['album-covers', 'album-backgrounds', 'album-photos', 'portfolio-photos', 'site-assets'] as const;

/** Validated MIME type -> file extension. The extension never comes from the client file name. */
const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

export function isUploadBucket(bucket: unknown): bucket is (typeof UPLOAD_BUCKETS)[number] {
  return typeof bucket === 'string' && (UPLOAD_BUCKETS as readonly string[]).includes(bucket);
}

export function uploadExtension(mime: unknown): string | null {
  return typeof mime === 'string' && Object.prototype.hasOwnProperty.call(MIME_EXT, mime) ? MIME_EXT[mime] : null;
}
