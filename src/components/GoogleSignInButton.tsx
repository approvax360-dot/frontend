import { useEffect, useRef, useState } from 'react';
import api from '../services/api';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            use_fedcm_for_prompt?: boolean;
            ux_mode?: 'popup' | 'redirect';
            context?: 'signin' | 'signup' | 'use';
          }) => void;
          disableAutoSelect: () => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: 'standard' | 'icon';
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

const ENV_GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();

let gsiInitializedForClientId: string | null = null;

const isValidGoogleClientId = (value: string | undefined | null): value is string =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.endsWith('.apps.googleusercontent.com');

const loadGsiScript = (): Promise<void> => {
  if (window.google?.accounts?.id) {
    return Promise.resolve();
  }

  const existing = document.querySelector<HTMLScriptElement>('script[data-google-gsi]');
  if (existing) {
    return new Promise((resolve, reject) => {
      if (window.google?.accounts?.id) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google sign-in')), {
        once: true,
      });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.googleGsi = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Google sign-in'));
    document.head.appendChild(script);
  });
};

const resolveGoogleClientId = async (): Promise<string | null> => {
  if (isValidGoogleClientId(ENV_GOOGLE_CLIENT_ID)) {
    return ENV_GOOGLE_CLIENT_ID;
  }

  try {
    const response = await api.get('/auth/google-config');
    const clientId = response.data?.clientId;
    return isValidGoogleClientId(clientId) ? clientId : null;
  } catch {
    return null;
  }
};

const ensureGsiInitialized = (clientId: string, onCredential: (credential: string) => void) => {
  if (!window.google?.accounts?.id) return;

  if (gsiInitializedForClientId !== clientId) {
    window.google.accounts.id.initialize({
      client_id: clientId,
      callback: (response) => {
        if (response.credential) {
          onCredential(response.credential);
        }
      },
      auto_select: false,
      cancel_on_tap_outside: true,
      use_fedcm_for_prompt: false,
      ux_mode: 'popup',
      context: 'signin',
    });
    window.google.accounts.id.disableAutoSelect?.();
    gsiInitializedForClientId = clientId;
  }
};

const CUSTOM_BUTTON_CLASS =
  'flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 shadow-sm';

type GoogleSignInButtonProps = {
  onSuccess: (credential: string) => void;
  onError?: (message: string) => void;
  disabled?: boolean;
};

const GoogleSignInButton = ({ onSuccess, onError, disabled }: GoogleSignInButtonProps) => {
  const gsiContainerRef = useRef<HTMLDivElement>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const [clientId, setClientId] = useState<string | null>(
    isValidGoogleClientId(ENV_GOOGLE_CLIENT_ID) ? ENV_GOOGLE_CLIENT_ID : null
  );
  const [configLoading, setConfigLoading] = useState(!isValidGoogleClientId(ENV_GOOGLE_CLIENT_ID));
  const [gsiReady, setGsiReady] = useState(false);

  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    if (clientId) return;

    let cancelled = false;

    const loadConfig = async () => {
      const resolved = await resolveGoogleClientId();
      if (cancelled) return;
      setClientId(resolved);
      setConfigLoading(false);
      if (!resolved) {
        onErrorRef.current?.('Google sign-in is temporarily unavailable.');
      }
    };

    void loadConfig();

    return () => {
      cancelled = true;
    };
  }, [clientId]);

  useEffect(() => {
    if (!clientId || disabled) return;

    let cancelled = false;

    const mountGsiButton = async () => {
      try {
        await loadGsiScript();
        if (cancelled || !gsiContainerRef.current) return;

        ensureGsiInitialized(clientId, (credential) => onSuccessRef.current(credential));

        gsiContainerRef.current.innerHTML = '';
        window.google!.accounts.id.renderButton(gsiContainerRef.current, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          width: gsiContainerRef.current.offsetWidth || 400,
        });
        setGsiReady(true);
      } catch {
        onErrorRef.current?.('Failed to load Google sign-in');
      }
    };

    void mountGsiButton();

    return () => {
      cancelled = true;
      setGsiReady(false);
    };
  }, [clientId, disabled]);

  const handleUnavailableClick = () => {
    onErrorRef.current?.('Google sign-in is temporarily unavailable.');
  };

  if (configLoading) {
    return (
      <div className={`${CUSTOM_BUTTON_CLASS} text-slate-400`} aria-busy="true">
        <GoogleIcon />
        Sign in with Google
      </div>
    );
  }

  if (!clientId) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={handleUnavailableClick}
        className={`${CUSTOM_BUTTON_CLASS} hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <GoogleIcon />
        Sign in with Google
      </button>
    );
  }

  return (
    <div className={`relative h-11 w-full ${disabled ? 'pointer-events-none opacity-50' : ''}`}>
      {/* Visible conventional button */}
      <div className={`${CUSTOM_BUTTON_CLASS} pointer-events-none`} aria-hidden="true">
        <GoogleIcon />
        Sign in with Google
      </div>

      {/* Invisible GIS button captures clicks without showing account personalization */}
      <div
        ref={gsiContainerRef}
        className={`absolute inset-0 z-10 overflow-hidden opacity-[0.01] ${gsiReady ? '' : 'pointer-events-none'}`}
        aria-label="Sign in with Google"
      />
    </div>
  );
};

export default GoogleSignInButton;

const GoogleIcon = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);
