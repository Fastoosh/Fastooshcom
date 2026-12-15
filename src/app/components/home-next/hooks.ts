import { useEffect, useState, type RefObject } from 'react';

const media = (q: string) => window.matchMedia(q).matches;

export const prefersReduced = () => media('(prefers-reduced-motion: reduce)');
export const hasMouse = () => media('(hover: hover) and (pointer: fine)');
export const savesData = () => !!(navigator as any).connection?.saveData;
/** Films may start by themselves. */
export const canAutoplay = () => !prefersReduced() && !savesData();

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => media(query));
  useEffect(() => {
    const m = window.matchMedia(query);
    const update = () => setMatches(m.matches);
    update();
    m.addEventListener('change', update);
    return () => m.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export function useInView(ref: RefObject<Element | null>, rootMargin = '0px', once = false) {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const io = new IntersectionObserver(([e]) => {
      setInView(e.isIntersecting);
      if (e.isIntersecting && once) io.disconnect();
    }, { rootMargin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, rootMargin, once]);
  return inView;
}
