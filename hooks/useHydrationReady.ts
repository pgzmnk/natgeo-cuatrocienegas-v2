import { useState, useEffect } from 'react';

export const useHydrationReady = (enabled: boolean = true): boolean => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsReady(false);
      return;
    }

    let mounted = true;
    let timeoutId: NodeJS.Timeout;

    const initialize = async () => {
      try {
        await Promise.race([
          document.fonts.ready,
          new Promise(resolve => setTimeout(resolve, 1000))
        ]);
      } catch {
        // Continue if font loading fails
      }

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

      timeoutId = setTimeout(() => {
        if (mounted) setIsReady(true);
      }, 50);
    };

    initialize();

    return () => {
      mounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [enabled]);

  return isReady;
};

export default useHydrationReady;
