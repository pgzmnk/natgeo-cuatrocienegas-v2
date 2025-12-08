import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export const useHydrationReady = (enabled: boolean = true): boolean => {
  const pathname = usePathname();
  const [isReady, setIsReady] = useState(false);
  const initCountRef = useRef(0);

  useEffect(() => {
    setIsReady(false);
    initCountRef.current++;
  }, [pathname]);

  useEffect(() => {
    if (!enabled) {
      setIsReady(false);
      return;
    }

    let mounted = true;
    let timeoutId: NodeJS.Timeout;
    const currentInit = ++initCountRef.current;

    const initialize = async () => {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise(resolve => setTimeout(resolve, 1000))
        ]);
      } catch {}

      if (!mounted || currentInit !== initCountRef.current) return;

      const waitForFrames = (count: number): Promise<void> => {
        return new Promise(resolve => {
          let remaining = count;
          const tick = () => {
            remaining--;
            if (remaining <= 0) resolve();
            else requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        });
      };

      await waitForFrames(3);
      if (!mounted || currentInit !== initCountRef.current) return;

      timeoutId = setTimeout(() => {
        if (mounted && currentInit === initCountRef.current) {
          setIsReady(true);
        }
      }, 50);
    };

    initialize();

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [enabled, pathname]);

  return isReady;
};

export default useHydrationReady;
