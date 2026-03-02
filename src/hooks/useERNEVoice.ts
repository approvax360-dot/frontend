import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';

const DEFAULT_STORAGE_KEY = 'erne_voice_enabled';

function readInitialVoiceSetting(storageKey: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === null) return fallback;
    return saved === 'true';
  } catch {
    return fallback;
  }
}

export function useERNEVoice(defaultEnabled: boolean = true) {
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(() =>
    readInitialVoiceSetting(DEFAULT_STORAGE_KEY, defaultEnabled)
  );
  const [isSpeaking, setIsSpeaking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const cleanupAudioUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    cleanupAudioUrl();
    setIsSpeaking(false);
  }, [cleanupAudioUrl]);

  const speak = useCallback(
    async (text: string) => {
      if (!isVoiceEnabled) return;

      const normalized = text.trim();
      if (!normalized) return;

      // Keep TTS concise and avoid very long monologues.
      const clipped = normalized.length > 450 ? `${normalized.slice(0, 447)}...` : normalized;

      try {
        stop();
        const response = await api.erne.tts(clipped);
        const audioBlob = new Blob([response.data], { type: 'audio/mpeg' });
        const objectUrl = URL.createObjectURL(audioBlob);
        objectUrlRef.current = objectUrl;

        const audio = new Audio(objectUrl);
        audioRef.current = audio;

        audio.onended = () => {
          setIsSpeaking(false);
          cleanupAudioUrl();
        };
        audio.onerror = () => {
          setIsSpeaking(false);
          cleanupAudioUrl();
        };

        setIsSpeaking(true);
        await audio.play();
      } catch (error: any) {
        setIsSpeaking(false);
        cleanupAudioUrl();
        console.warn('[ERNE Voice] TTS playback failed:', error?.message || error);
      }
    },
    [cleanupAudioUrl, isVoiceEnabled, stop]
  );

  const toggleVoice = useCallback(() => {
    setIsVoiceEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(DEFAULT_STORAGE_KEY, String(next));
      } catch {
        // no-op
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isVoiceEnabled,
    isSpeaking,
    speak,
    stop,
    toggleVoice,
  };
}

