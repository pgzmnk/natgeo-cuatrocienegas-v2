let initialized = false;

function init() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }

  let timeout: ReturnType<typeof setTimeout>;
  window.addEventListener('scroll', () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      const scrollY = Math.round(window.scrollY);
      if (scrollY > 10) {
        try {
          sessionStorage.setItem(`scroll:${window.location.pathname}`, String(scrollY));
        } catch {}
      }
    }, 150);
  }, { passive: true });
}

init();

export function getSavedScrollPosition(path: string): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = sessionStorage.getItem(`scroll:${path}`);
    if (saved !== null) {
      const pos = parseInt(saved, 10);
      return isNaN(pos) ? null : pos;
    }
  } catch {}
  return null;
}
