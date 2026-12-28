import { useEffect, useRef } from 'react';

export const APP_REFRESH_EVENT = 'fitrack:refresh';

export function useAppRefresh(callback: () => void) {
  const savedCallback = useRef(callback);
  savedCallback.current = callback;

  useEffect(() => {
    const handler = () => savedCallback.current();
    window.addEventListener(APP_REFRESH_EVENT, handler);
    return () => window.removeEventListener(APP_REFRESH_EVENT, handler);
  }, []);
}
