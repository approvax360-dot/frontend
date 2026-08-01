type AttachmentDisposition = 'inline' | 'attachment';

function getApiBaseUrl(): string {
  const apiBase =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.MODE === 'development'
      ? 'http://localhost:3001/api'
      : 'https://api.approvax360.cloud/api');
  return apiBase.replace(/\/$/, '');
}

function getServerBaseUrl(): string {
  return getApiBaseUrl().replace(/\/api$/, '');
}

export function isCloudinaryUrl(filepath: string): boolean {
  return filepath.startsWith('http') && filepath.includes('res.cloudinary.com');
}

/**
 * Cloudinary parses `.` and `,` as transformation separators and rejects most
 * punctuation, so `fl_attachment:report (2).xlsx` fails with "Invalid flag in
 * transformation". The extension is dropped because Cloudinary appends the
 * asset's own format to the download filename.
 */
function sanitizeFilename(filename: string): string {
  const withoutExtension = filename.replace(/\.[^./\\]+$/, '');
  const safe = withoutExtension
    .replace(/[^A-Za-z0-9 _-]+/g, '_')
    .replace(/[\s_]*_[\s_]*/g, '_')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s_]+|[\s_]+$/g, '');
  return safe || 'download';
}

/**
 * Build a Cloudinary delivery URL. Forced downloads get an `fl_attachment`
 * flag; inline viewing gets no flag at all, since Cloudinary already serves
 * assets with their correct Content-Type and there is no `fl_inline` flag.
 */
export function getCloudinaryDeliveryUrl(
  secureUrl: string,
  filename: string,
  disposition: AttachmentDisposition = 'inline'
): string {
  if (!isCloudinaryUrl(secureUrl)) return secureUrl;

  const cleanUrl = secureUrl.replace('/upload/fl_inline/', '/upload/');

  if (disposition === 'inline' || cleanUrl.includes('fl_attachment')) {
    return cleanUrl;
  }

  if (cleanUrl.includes('/upload/')) {
    const flag = `fl_attachment:${encodeURIComponent(sanitizeFilename(filename))}`;
    return cleanUrl.replace('/upload/', `/upload/${flag}/`);
  }

  return cleanUrl;
}

/** Resolve legacy local upload paths to the backend /uploads static route. */
export function resolveLegacyUploadUrl(filepath: string): string {
  if (!filepath) return '#';
  const normalizedPath = filepath.startsWith('/') ? filepath : `/${filepath}`;
  return `${getServerBaseUrl()}${normalizedPath}`;
}

export function resolveAttachmentUrl(filepath: string): string {
  if (!filepath) return '#';
  if (filepath.startsWith('http')) return filepath;
  return resolveLegacyUploadUrl(filepath);
}

export function getAttachmentViewUrl(filepath: string, filename: string): string {
  if (!filepath) return '#';
  if (isCloudinaryUrl(filepath)) {
    return getCloudinaryDeliveryUrl(filepath, filename, 'inline');
  }
  return resolveLegacyUploadUrl(filepath);
}

export function getAttachmentDownloadUrl(filepath: string, filename: string): string {
  if (!filepath) return '#';
  if (isCloudinaryUrl(filepath)) {
    return getCloudinaryDeliveryUrl(filepath, filename, 'attachment');
  }
  return resolveLegacyUploadUrl(filepath);
}

export function getTaskAttachmentFileUrl(
  taskId: string,
  attachmentId: string,
  disposition: AttachmentDisposition = 'inline'
): string {
  return `${getApiBaseUrl()}/tasks/${taskId}/attachments/${attachmentId}/file?disposition=${disposition}`;
}

export function getSubtaskAttachmentFileUrl(
  subtaskId: string,
  attachmentId: string,
  disposition: AttachmentDisposition = 'inline'
): string {
  return `${getApiBaseUrl()}/subtasks/${subtaskId}/attachments/${attachmentId}/file?disposition=${disposition}`;
}

export function canPreviewAttachment(mimeType?: string | null, filename?: string): boolean {
  if (mimeType?.startsWith('image/')) return true;
  if (mimeType === 'application/pdf') return true;

  const ext = filename?.split('.').pop()?.toLowerCase() || '';
  return ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'pdf'].includes(ext);
}
