import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType, type Location, type NavigationType } from 'react-router-dom';

export interface DisplayedRoute {
  location: Location;
  navigationType: NavigationType;
  index: number;
}

const historyIndex = () => window.history.state?.idx ?? 0;
const supportsVT = typeof document !== 'undefined' && typeof document.startViewTransition === 'function';
if (supportsVT) document.documentElement.classList.add('has-vt');

export const usePageTransition = (): DisplayedRoute => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState<DisplayedRoute>(() => ({ location, navigationType, index: historyIndex() }));
  const previous = useRef(shown);
  const nativeTransition = useRef(false);

  useLayoutEffect(() => {
    const onPop = (event: PopStateEvent) => { nativeTransition.current = !!event.hasUAVisualTransition; };
    window.addEventListener('popstate', onPop, true);
    return () => window.removeEventListener('popstate', onPop, true);
  }, []);

  useLayoutEffect(() => {
    const from = previous.current;
    const index = historyIndex();
    const native = navigationType === 'POP' && nativeTransition.current;
    nativeTransition.current = false;
    if (from.location.key === location.key) return;

    const show = () => {
      previous.current = { location, navigationType, index };
      setShown(previous.current);
    };

    const returning = navigationType === 'REPLACE' && location.state?.returning === true;
    if (!supportsVT || native || (navigationType === 'REPLACE' && !returning) ||
        from.location.pathname === location.pathname ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show();
      return;
    }

    // POP covers both Back and Forward. A system swipe already supplies its own motion.
    const root = document.documentElement;
    root.dataset.nav = returning || (navigationType === 'POP' && index < from.index) ? 'back' : 'forward';
    let cancelled = false;
    try {
      const transition = document.startViewTransition(() => {
        // skipTransition still runs the update callback, even on a rapid Back.
        if (!cancelled) flushSync(show);
      });
      const clear = () => {
        if (!cancelled) delete root.dataset.nav;
      };
      transition.finished.then(clear, clear);
      return () => {
        cancelled = true;
        delete root.dataset.nav;
        transition.skipTransition();
      };
    } catch {
      delete root.dataset.nav;
      show();
    }
  }, [location, navigationType]);

  return shown;
};
