import { useEffect, useState, useRef } from 'react';

interface StickyHorizontalScrollbarProps {
  containerRef: React.RefObject<HTMLDivElement>;
  showPagination?: boolean; // Whether pagination is shown below
}

const StickyHorizontalScrollbar = ({ containerRef, showPagination = false }: StickyHorizontalScrollbarProps) => {
  const [scrollLeft, setScrollLeft] = useState(0);
  const [maxScroll, setMaxScroll] = useState(0);
  const [clientWidth, setClientWidth] = useState(0);
  const scrollbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateScroll = () => {
      if (container) {
        setScrollLeft(container.scrollLeft);
        const max = container.scrollWidth - container.clientWidth;
        setMaxScroll(max);
        setClientWidth(container.clientWidth);
      }
    };

    // Initial update
    updateScroll();

    // Listen to scroll events
    container.addEventListener('scroll', updateScroll, { passive: true });
    
    // Listen to resize events
    const resizeObserver = new ResizeObserver(updateScroll);
    resizeObserver.observe(container);
    
    window.addEventListener('resize', updateScroll, { passive: true });

    return () => {
      container.removeEventListener('scroll', updateScroll);
      resizeObserver.disconnect();
      window.removeEventListener('resize', updateScroll);
    };
  }, [containerRef]);

  const handleScrollbarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const container = containerRef.current;
    if (container) {
      container.scrollLeft = parseInt(e.target.value);
    }
  };

  // Don't show scrollbar if there's no horizontal overflow
  if (maxScroll <= 0) return null;

  // Calculate the scrollbar track width based on visible area
  const scrollbarTrackWidth = clientWidth;
  const scrollbarThumbWidth = Math.max(40, (clientWidth / (maxScroll + clientWidth)) * scrollbarTrackWidth);
  const scrollbarThumbLeft = maxScroll > 0 ? (scrollLeft / maxScroll) * (scrollbarTrackWidth - scrollbarThumbWidth) : 0;

  return (
    <div 
      ref={scrollbarRef}
      className="fixed left-0 right-0 h-8 bg-slate-100/95 dark:bg-slate-800/95 border-t border-slate-300 dark:border-slate-600 z-[55] shadow-lg backdrop-blur-sm lg:left-[256px]"
      style={{ bottom: showPagination ? '40px' : '0' }}
    >
      <div className="relative h-full w-full flex items-center px-4">
        {/* Scrollbar track */}
        <div className="relative flex-1 h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
          {/* Scrollbar thumb */}
          <div
            className="absolute h-3 bg-slate-400 dark:bg-slate-500 rounded-full cursor-grab active:cursor-grabbing hover:bg-slate-500 dark:hover:bg-slate-400 transition-all duration-150 shadow-sm"
            style={{
              left: `${scrollbarThumbLeft}px`,
              width: `${scrollbarThumbWidth}px`,
              minWidth: '40px',
            }}
            onMouseDown={(e) => {
              e.preventDefault();
              const startX = e.clientX;
              const startScrollLeft = scrollLeft;
              
              const handleMouseMove = (moveEvent: MouseEvent) => {
                const deltaX = moveEvent.clientX - startX;
                const scrollRatio = maxScroll / (scrollbarTrackWidth - scrollbarThumbWidth);
                const newScrollLeft = Math.max(0, Math.min(maxScroll, startScrollLeft + (deltaX * scrollRatio)));
                const container = containerRef.current;
                if (container) {
                  container.scrollLeft = newScrollLeft;
                }
              };
              
              const handleMouseUp = () => {
                document.removeEventListener('mousemove', handleMouseMove);
                document.removeEventListener('mouseup', handleMouseUp);
              };
              
              document.addEventListener('mousemove', handleMouseMove);
              document.addEventListener('mouseup', handleMouseUp);
            }}
          />
        </div>
        
        {/* Invisible range input for keyboard/accessibility */}
        <input
          type="range"
          min="0"
          max={maxScroll}
          value={scrollLeft}
          onChange={handleScrollbarChange}
          className="absolute inset-0 w-full h-full cursor-pointer opacity-0 z-10"
          style={{ WebkitAppearance: 'none', appearance: 'none' }}
          aria-label="Horizontal scroll"
        />
      </div>
    </div>
  );
};

export default StickyHorizontalScrollbar;

