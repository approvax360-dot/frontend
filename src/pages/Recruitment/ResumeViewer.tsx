import { useEffect, useState } from 'react';
import api from '../../services/api';

export function resumeHref(url?: string | null) {
  if (!url) return '';
  if (/^https?:/i.test(url)) return url;
  const apiBase = import.meta.env.VITE_API_URL || (import.meta.env.MODE === 'development' ? 'http://localhost:3001/api' : 'https://api.approvax360.cloud/api');
  return `${apiBase.replace(/\/api\/?$/, '')}/${url.replace(/^\//, '')}`;
}

export function resumeKind(url?: string | null) {
  const value = (url || '').toLowerCase();
  if (/\.(png|jpe?g|gif|webp)(\?|$)/.test(value)) return 'image';
  if (/\.pdf(\?|$)/.test(value)) return 'pdf';
  if (/\.(docx?|rtf)(\?|$)/.test(value)) return 'document';
  return 'file';
}

export default function ResumeViewer({
  url,
  title,
  compact = false,
}: {
  url: string;
  title: string;
  compact?: boolean;
}) {
  const kind = resumeKind(url);
  const [src, setSrc] = useState('');
  const [html, setHtml] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let objectUrl = '';
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      setHtml('');
      setSrc('');
      try {
        if (kind === 'pdf' || kind === 'image') {
          const res = await api.get('/recruitment/resumes/file', {
            params: { path: url },
            responseType: 'blob',
          });
          objectUrl = URL.createObjectURL(res.data);
          if (!cancelled) setSrc(objectUrl);
        } else {
          const res = await api.get('/recruitment/resumes/preview', { params: { path: url } });
          if (!cancelled) setHtml(res.data.html || '');
        }
      } catch {
        if (!cancelled) setError('Could not open this resume. Use Open file to download it.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, kind]);

  const height = compact ? 'h-80' : 'h-full';

  if (loading) {
    return <p className="px-4 py-8 text-sm text-slate-500">Opening resume…</p>;
  }
  if (error) {
    return <p className="px-4 py-8 text-sm text-rose-600">{error}</p>;
  }
  if (kind === 'image' && src) {
    return <img src={src} alt={title} className={`${height} w-full object-contain bg-slate-50 dark:bg-slate-950`} />;
  }
  if (kind === 'pdf' && src) {
    return <iframe title={title} src={src} className={`${height} w-full bg-white`} />;
  }
  if (html) {
    return (
      <iframe
        title={title}
        sandbox=""
        srcDoc={`<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;padding:24px;font:14px/1.55 system-ui,sans-serif;color:#0f172a;background:#fff}pre{white-space:pre-wrap}</style></head><body>${html}</body></html>`}
        className={`${height} w-full bg-white`}
      />
    );
  }
  return (
    <div className={`${height} flex flex-col items-center justify-center gap-3 p-8 text-center`}>
      <p className="text-sm text-slate-600 dark:text-slate-300">This resume cannot be displayed inside the window. Open the uploaded file to verify it.</p>
      <a className="text-sm font-medium text-indigo-600" href={resumeHref(url)} target="_blank" rel="noreferrer">
        Open resume file
      </a>
    </div>
  );
}
