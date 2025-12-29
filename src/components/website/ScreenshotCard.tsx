import { useMemo, useState } from 'react';

type ScreenshotCardProps = {
  src: string; // e.g. "/screenshots/dashboard.png"
  alt: string;
  fallback?: React.ReactNode;
  className?: string;
};

export default function ScreenshotCard({ src, alt, fallback, className = '' }: ScreenshotCardProps) {
  const [failed, setFailed] = useState(false);

  const content = useMemo(() => {
    if (failed) return fallback ?? null;
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="block h-auto w-full rounded-2xl border border-white/10 bg-slate-950/40"
      />
    );
  }, [alt, failed, fallback, src]);

  return <div className={className}>{content}</div>;
}
















