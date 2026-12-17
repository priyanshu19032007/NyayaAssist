import { useEffect, useRef, useState } from 'react';

/**
 * Lightweight IntersectionObserver hook for GPU-accelerated scroll reveal.
 * Respects `prefers-reduced-motion` and reveals immediately if reduced motion is enabled.
 */
export function useScrollReveal({
  threshold = 0.08,
  rootMargin = '0px 0px -24px 0px',
  once = true,
} = {}) {
  const ref = useRef(null);
  const [isRevealed, setIsRevealed] = useState(() => {
    if (typeof window === 'undefined') return true;
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return true;
    }
    return !('IntersectionObserver' in window);
  });

  useEffect(() => {
    if (isRevealed && once) return undefined;

    const element = ref.current;
    if (!element) return undefined;

    if (
      typeof window === 'undefined' ||
      !('IntersectionObserver' in window) ||
      (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      setIsRevealed(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsRevealed(true);
            if (once) {
              observer.unobserve(entry.target);
            }
          } else if (!once) {
            setIsRevealed(false);
          }
        });
      },
      { threshold, rootMargin }
    );

    observer.observe(element);

    // Fallback safety timer in case element is already visible or observer is delayed
    const rect = element.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) {
      setIsRevealed(true);
      if (once) observer.unobserve(element);
    }

    return () => observer.disconnect();
  }, [threshold, rootMargin, once, isRevealed]);

  return { ref, isRevealed };
}

export default useScrollReveal;
