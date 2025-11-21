import { useEffect, useRef } from 'react';

export const useScrollLock = (lock: boolean) => {
  const scrollPosition = useRef(0);

  useEffect(() => {
    if (lock) {
      // Save the current scroll position
      scrollPosition.current = window.pageYOffset;

      // Add styles to prevent scroll without changing position
      const originalStyle = window.getComputedStyle(document.body).overflow;
      document.body.dataset.scrollLock = 'true';
      document.body.style.overflow = 'hidden';

      // For iOS Safari
      document.body.style.touchAction = 'none';

      // Prevent scroll events
      const preventScroll = (e: Event) => {
        e.preventDefault();
        e.stopPropagation();
        return false;
      };

      // Add wheel event listener with passive: false
      document.addEventListener('wheel', preventScroll, { passive: false });
      document.addEventListener('touchmove', preventScroll, { passive: false });

      return () => {
        delete document.body.dataset.scrollLock;
        document.body.style.overflow = originalStyle;
        document.body.style.touchAction = '';

        document.removeEventListener('wheel', preventScroll);
        document.removeEventListener('touchmove', preventScroll);
      };
    }
  }, [lock]);
};