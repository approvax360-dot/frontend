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
    <div className={`relative flex min-h-screen flex-col overflow-hidden bg-slate-900 ${className}`}>
      <img
        key={reflection.imageUrl}
        src={imageSrc}
        alt=""
        className="absolute inset-0 z-0 h-full w-full object-cover object-[center_35%] grayscale-[0.35] saturate-[0.75] brightness-[0.93] contrast-[0.92] transition-opacity duration-500"
        loading="eager"
        fetchpriority="high"
        onError={() => {
          if (imageSrc !== DEFAULT_LOGIN_HERO_IMAGE) {
            setImageSrc(DEFAULT_LOGIN_HERO_IMAGE);
          }
        }}
      />

      {/* Behind card + bar — solid slate at bottom merges into values bar */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] h-[55%] min-h-[300px] bg-gradient-to-t from-slate-900 from-[3.5rem] via-slate-900/80 via-[38%] to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 flex flex-1 flex-col justify-end p-8 pb-6 xl:p-10 xl:pb-8">
        <ReflectionCard reflection={reflection} />
      </div>

      <CultureValuesBar />
    </div>
  );
};

export default LoginCulturePanel;
