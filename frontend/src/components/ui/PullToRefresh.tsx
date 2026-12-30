import { useEffect, useRef, useState, type ReactNode } from 'react';
import { APP_REFRESH_EVENT } from '../../hooks/useAppRefresh';

const THRESHOLD = 64;
const MAX_PULL = 104;
const HOLD_MS = 650;

interface PullToRefreshProps {
  children: ReactNode;
  className?: string;
  id?: string;
  onRefresh?: () => void | Promise<void>;
}

export default function PullToRefresh({ children, className = '', id, onRefresh }: PullToRefreshProps) {
  const containerRef = useRef<HTMLElement>(null);
  const startY = useRef<number | null>(null);
  const startX = useRef<number | null>(null);
  const pulling = useRef(false);
  const refreshingRef = useRef(false);
  const pullRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const onRefreshRef = useRef(onRefresh);
  onRefreshRef.current = onRefresh;

  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const reset = () => {
      startY.current = null;
      startX.current = null;
      pulling.current = false;
      pullRef.current = 0;
      setPullDistance(0);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2 || document.body.style.overflow === 'hidden') return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [role="dialog"], [aria-modal="true"], .overflow-x-auto')) {
        return;
      }

      startY.current = e.touches[0].clientY;
      startX.current = e.touches[0].clientX;
      pulling.current = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY.current === null || startX.current === null || refreshingRef.current) return;
      if (window.scrollY > 2 && !pulling.current) {
        reset();
        return;
      }

      const dy = e.touches[0].clientY - startY.current;
      const dx = e.touches[0].clientX - startX.current;

      if (!pulling.current) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
          reset();
          return;
        }
        if (dy < 0) {
          reset();
          return;
        }
        if (dy > 10) {
          pulling.current = true;
        } else {
          return;
        }
      }

      const nextPull = Math.min(MAX_PULL, Math.max(0, dy * 0.5));
      pullRef.current = nextPull;
      setPullDistance(nextPull);
      if (nextPull > 4) {
        e.preventDefault();
      }
    };

    const onTouchEnd = () => {
      if (!pulling.current) {
        reset();
        return;
      }

      const reached = pullRef.current >= THRESHOLD;
      startY.current = null;
      startX.current = null;
      pulling.current = false;

      if (!reached) {
        pullRef.current = 0;
        setPullDistance(0);
        return;
      }

      refreshingRef.current = true;
      setIsRefreshing(true);
      setPullDistance(56);
      if (onRefreshRef.current) {
        Promise.resolve(onRefreshRef.current()).catch(() => {});
      } else {
        window.dispatchEvent(new Event(APP_REFRESH_EVENT));
        window.dispatchEvent(new Event('fitrack:refresh-notifications'));
      }

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        refreshingRef.current = false;
        setIsRefreshing(false);
        pullRef.current = 0;
        setPullDistance(0);
      }, HOLD_MS);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', reset);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const progress = Math.min(1, pullDistance / THRESHOLD);
  const ready = pullDistance >= THRESHOLD;
  const visible = pullDistance > 2 || isRefreshing;

  return (
    <main ref={containerRef} id={id} role="main" className={`relative ${className}`}>
      {/* Floating Pull-to-Refresh Indicator (Material 3 style, mobile/touch only) */}
      <div
        aria-live="polite"
        aria-hidden={!visible}
        style={{
          transform: `translate(-50%, ${visible ? Math.min(pullDistance, 78) - 24 : -56}px)`,
          opacity: isRefreshing ? 1 : progress,
        }}
        className={`fixed left-1/2 top-[calc(0.75rem+env(safe-area-inset-top))] z-50 md:hidden pointer-events-none w-10 h-10 rounded-full bg-white/95 backdrop-blur-md border border-gray-200 shadow-lg flex items-center justify-center ${
          isRefreshing || pullDistance === 0 ? 'transition-all duration-200 ease-out' : ''
        }`}
      >
        {isRefreshing ? (
          <span className="material-symbols-outlined text-[20px] text-primary animate-spin">
            progress_activity
          </span>
        ) : (
          <span
            style={{ transform: `rotate(${ready ? 180 : progress * 180}deg)` }}
            className={`material-symbols-outlined text-[20px] transition-colors ${
              ready ? 'text-primary' : 'text-on-surface-variant'
            }`}
          >
            arrow_downward
          </span>
        )}
      </div>

      {children}
    </main>
  );
}
