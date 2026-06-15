import { useEffect, useState } from 'react';
import type { LoginReflection } from '../../types/loginReflection';
import { DEFAULT_LOGIN_HERO_IMAGE } from '../../data/loginReflections';
import ReflectionCard from './ReflectionCard';
import CultureValuesBar from './CultureValuesBar';

type LoginCulturePanelProps = {
  reflection: LoginReflection;
  className?: string;
};

const LoginCulturePanel = ({ reflection, className = '' }: LoginCulturePanelProps) => {
  const [imageSrc, setImageSrc] = useState(reflection.imageUrl);

  useEffect(() => {
    setImageSrc(reflection.imageUrl);
  }, [reflection.imageUrl]);

  return (
    <div className={`relative flex min-h-screen flex-col overflow-hidden bg-slate-800 ${className}`}>
      <img
        src={imageSrc}
        alt=""
        className="absolute inset-0 h-full w-full object-cover object-[center_40%] grayscale-[0.15] saturate-[0.85] brightness-[0.9] contrast-[0.95]"
        loading="eager"
        fetchpriority="high"
        onError={() => {
          if (imageSrc !== DEFAULT_LOGIN_HERO_IMAGE) {
            setImageSrc(DEFAULT_LOGIN_HERO_IMAGE);
          }
        }}
      />

      {/* Soft atmosphere — calm, legible overlay */}
      <div className="pointer-events-none absolute inset-0 bg-indigo-950/15" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900/35 via-slate-900/10 to-transparent" />

      <div className="relative z-10 flex flex-1 flex-col justify-end p-8 pb-5 xl:p-10 xl:pb-6">
        <ReflectionCard reflection={reflection} />
      </div>

      <CultureValuesBar />
    </div>
  );
};

export default LoginCulturePanel;
