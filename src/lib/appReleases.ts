const API_BASE_URL = import.meta.env.VITE_API_URL ||
  (import.meta.env.MODE === 'development'
    ? 'http://localhost:3001/api'
    : 'https://api.approvax360.cloud/api');

export type PublicAppRelease = {
  platform: 'android' | 'ios';
  version: string;
  notes: string;
  originalName: string;
  size: number;
  storeUrl?: string;
  uploadedAt: string;
  downloadPath: string;
};

export type PublicAppReleases = {
  android: PublicAppRelease | null;
  ios: PublicAppRelease | null;
};

export function appApiBase() {
  return API_BASE_URL.replace(/\/$/, '');
}

export function appDownloadUrl(release: PublicAppRelease) {
  if (release.storeUrl) return release.storeUrl;
  return `${appApiBase()}${release.downloadPath.replace(/^\/api/, '')}`;
}

export async function fetchPublicAppReleases(): Promise<PublicAppReleases> {
  const res = await fetch(`${appApiBase()}/app-releases`);
  if (!res.ok) throw new Error('Failed to load app downloads');
  return res.json();
}

export function formatAppSize(size?: number) {
  if (!size) return '';
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}
