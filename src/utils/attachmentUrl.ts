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

function sanitizeFilename(filename: string): string {
  return filename.replace(/,/g, '_');
}

export function getCloudinaryDeliveryUrl(
  secureUrl: string,
  filename: string,
  disposition: AttachmentDisposition = 'inline'
): string {
  if (!isCloudinaryUrl(secureUrl)) return secureUrl;

  if (secureUrl.includes('fl_attachment') || secureUrl.includes('fl_inline')) {
    return secureUrl;
  }

  const flag =
    disposition === 'attachment'
      ? `fl_attachment:${sanitizeFilename(filename)}`
      : 'fl_inline';

  if (secureUrl.includes('/upload/')) {
    return secureUrl.replace('/upload/', `/upload/${flag}/`);
  }

  return secureUrl;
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
