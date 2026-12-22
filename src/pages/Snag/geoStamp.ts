export type PhotoGeo = {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  capturedAt: string;
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');

/** Always India Standard Time, whatever the device timezone is. */
function istStamp(d: Date): string {
  const ist = new Date(d.getTime() + 330 * 60_000);
  return (
    `${two(ist.getUTCDate())} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()}  ` +
    `${two(ist.getUTCHours())}:${two(ist.getUTCMinutes())}:${two(ist.getUTCSeconds())} IST (GMT +05:30)`
  );
}

const coord = (v: number, pos: string, neg: string) => `${Math.abs(v).toFixed(6)}° ${v >= 0 ? pos : neg}`;

export type GeoFix = { position: GeolocationPosition | null; reason?: string };

function getPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, options));
}

function geoReason(err: unknown): string {
  const code = (err as GeolocationPositionError | undefined)?.code;
  if (code === 1) return 'Location permission is blocked for this site — allow Location in the browser site settings.';
  if (code === 2) return 'Phone location (GPS) is off or unavailable — turn on Location and try again.';
  if (code === 3) return 'Could not get a location fix in time — try again near a window or in the open.';
  return 'Location could not be read on this device.';
}

/**
 * Never rejects. Tries precise GPS first, then a quicker network/cached fix
 * (GPS often can't lock indoors). `reason` explains a missing fix.
 */
async function currentPosition(): Promise<GeoFix> {
  if (!window.isSecureContext) {
    return { position: null, reason: 'Location needs the site to be opened over https://.' };
  }
  if (!('geolocation' in navigator)) {
    return { position: null, reason: 'This browser does not support location.' };
  }
  try {
    return { position: await getPosition({ enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 }) };
  } catch (err) {
    if ((err as GeolocationPositionError)?.code === 1) return { position: null, reason: geoReason(err) };
    try {
      return { position: await getPosition({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 5 * 60_000 }) };
    } catch (err2) {
      return { position: null, reason: geoReason(err2) };
    }
  }
}

async function loadImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    } catch {
      /* fall back to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const el = new Image();
    el.src = url;
    await el.decode();
    return el;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Burns a GPS-camera style stamp (label, latitude, longitude, accuracy, IST time) into the
 * bottom of the photo and returns the stamped JPEG plus the geo fields for `photoGeo`.
 * Falls back to the original file if the image can't be decoded.
 */
export async function stampGeoPhoto(
  file: File,
  label?: string,
  earlyFix?: Promise<GeoFix>,
): Promise<{ file: File; geo: PhotoGeo; geoWarning?: string }> {
  const capturedAt = new Date();
  // The early fix (started on the camera tap) often dies while the camera app has the page
  // in the background, so ask again now that the page is visible.
  let fix = earlyFix ? await earlyFix : await currentPosition();
  if (!fix.position && earlyFix && window.isSecureContext && 'geolocation' in navigator) {
    fix = await currentPosition();
  }
  const pos = fix.position;
  const geoWarning = pos ? undefined : fix.reason;
  const geo: PhotoGeo = { capturedAt: capturedAt.toISOString() };
  if (pos) {
    geo.latitude = pos.coords.latitude;
    geo.longitude = pos.coords.longitude;
    geo.accuracy = pos.coords.accuracy;
  }

  const lines = [
    ...(label?.trim() ? [label.trim()] : []),
    ...(pos
      ? [
          `Lat  ${coord(pos.coords.latitude, 'N', 'S')}`,
          `Long ${coord(pos.coords.longitude, 'E', 'W')}   Accuracy ±${Math.round(pos.coords.accuracy)} m`,
        ]
      : ['Location unavailable']),
    istStamp(capturedAt),
  ];

  try {
    const image = await loadImage(file);
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const w = Math.round(image.width * scale);
    const h = Math.round(image.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { file, geo, geoWarning };
    ctx.drawImage(image, 0, 0, w, h);

    const fontPx = Math.max(14, Math.round(w / 42));
    const lineH = Math.round(fontPx * 1.35);
    const pad = Math.round(fontPx * 0.8);
    const bandH = pad * 2 + lineH * lines.length;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, h - bandH, w, bandH);
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'top';
    lines.forEach((line, i) => {
      ctx.font = `${i === 0 && label?.trim() ? '600 ' : ''}${fontPx}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      ctx.fillText(line, pad, h - bandH + pad + i * lineH, w - pad * 2);
    });

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return { file, geo, geoWarning };
    return { file: new File([blob], `snag_${capturedAt.getTime()}.jpg`, { type: 'image/jpeg' }), geo, geoWarning };
  } catch {
    return { file, geo, geoWarning };
  }
}

/** Start the GPS fix early (e.g. when the camera button is tapped) so it is ready with the shot. */
export const startGeoFix = currentPosition;
