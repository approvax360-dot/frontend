import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { useEventStream } from '../contexts/EventStreamContext';

interface BroadcastMessage {
  id: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
}

const BroadcastBanner = () => {
  const { isConnected: sseConnected, subscribe } = useEventStream();
  const [broadcasts, setBroadcasts] = useState<BroadcastMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const fetchBroadcasts = async () => {
      try {
        const response = await api.get('/broadcasts/active');
        console.log('[BroadcastBanner] Fetched broadcasts:', response.data);
        setBroadcasts(response.data || []);
      } catch (error: any) {
        console.error('[BroadcastBanner] Failed to fetch broadcasts:', error);
        console.error('[BroadcastBanner] Error details:', error.response?.status, error.response?.data);
        // Don't set loading to false on error, so it keeps trying
        setBroadcasts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchBroadcasts();
    const unsubscribe = subscribe((evt) => {
      if (evt.type === 'broadcast.published') {
        fetchBroadcasts();
      }
    });
    // Slow 5-minute safety fallback only when SSE is disconnected
    const interval = sseConnected ? null : setInterval(fetchBroadcasts, 300_000);
    return () => {
      unsubscribe();
      if (interval) clearInterval(interval);
    };
  }, [sseConnected, subscribe]);

  // Auto-scroll animation
  useEffect(() => {
    if (!scrollContainerRef.current || !contentRef.current || broadcasts.length === 0) return;

    const container = scrollContainerRef.current;
    const content = contentRef.current;
    
    // Reset scroll position
    container.scrollLeft = 0;
    
    // Calculate if content overflows
    if (content.scrollWidth <= container.clientWidth) {
      return; // No need to scroll if content fits
    }

    let startTime: number | null = null;
    const scrollSpeed = 30; // pixels per second

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      
      const elapsed = timestamp - startTime;
      const scrollAmount = (elapsed / 1000) * scrollSpeed;
      const maxScroll = content.scrollWidth - container.clientWidth;
      
      if (scrollAmount < maxScroll) {
        container.scrollLeft = scrollAmount;
        animationRef.current = requestAnimationFrame(animate);
      } else {
        // Reset to start for seamless loop
        container.scrollLeft = 0;
        startTime = timestamp;
        animationRef.current = requestAnimationFrame(animate);
      }
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [broadcasts]);

  if (loading) {
    // Don't show anything while loading to avoid flicker
    return null;
  }

  if (broadcasts.length === 0) {
    // No broadcasts to show
    return null;
  }

  // Combine all messages into one scrolling text with type indicators
  const combinedMessages = broadcasts
    .map(b => {
      const typePrefix = {
        info: 'ℹ️',
        warning: '⚠️',
        error: '❌',
        success: '✅',
      }[b.type];
      return `${typePrefix} ${b.message}`;
    })
    .join(' • ');

  // Duplicate content for seamless loop
  const scrollingContent = `${combinedMessages} • ${combinedMessages} • `;

  return (
    <div className="flex-1 mx-2 overflow-hidden min-w-0">
      <div
        ref={scrollContainerRef}
        className="w-full overflow-x-auto whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        <div
          ref={contentRef}
          className="inline-block text-base font-semibold text-slate-900 dark:text-slate-100 py-1.5 px-2 rounded-md bg-slate-100/80 dark:bg-slate-800/80"
        >
          {scrollingContent}
        </div>
      </div>
    </div>
  );
};

export default BroadcastBanner;

