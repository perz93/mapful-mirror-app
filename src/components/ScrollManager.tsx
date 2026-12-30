import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Location, NavigationType } from 'react-router-dom';

const STORAGE_KEY = 'upvibe-scroll-positions';
const MAX_ENTRIES = 50;

const readStore = (): Record<string, number> => {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
};

const writeStore = (store: Record<string, number>) => {
  try {
    const keys = Object.keys(store);
    if (keys.length > MAX_ENTRIES) keys.slice(0, keys.length - MAX_ENTRIES).forEach((k) => delete store[k]);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch { /* stockage indisponible */ }
};

/**
 * Position de défilement, page par page :
 * - retour arrière (ou avant) : on retrouve l'endroit où on était ;
 * - nouvelle page : on part du haut.
 * Le contenu (liste, images) arrive parfois après l'affichage : on réessaie
 * pendant un court moment, et on s'arrête dès que l'utilisateur fait défiler.
 */
const ScrollManager = ({ location, navigationType }: { location: Location; navigationType: NavigationType }) => {
  const [positions] = useState(readStore);
  // Page à laquelle on attribue le défilement. Mise à jour AVANT de faire
  // défiler la nouvelle page : sinon le saut en haut de la page suivante
  // était enregistré sur la page qu'on quitte (retour en haut au 2e passage).
  const currentKey = useRef(location.key);
  const lastPath = useRef(location.pathname);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  // Keep scrolling in memory. Persist once on departure, including a tab close.
  useEffect(() => {
    const remember = () => { positions[currentKey.current] = window.scrollY; };
    const persist = () => { remember(); writeStore(positions); };
    window.addEventListener('scroll', remember, { passive: true });
    window.addEventListener('pagehide', persist);
    return () => {
      window.removeEventListener('scroll', remember);
      window.removeEventListener('pagehide', persist);
    };
  }, [positions]);

  useLayoutEffect(() => {
    if (currentKey.current !== location.key) writeStore(positions);
    currentKey.current = location.key;
    // Retour arrière (geste ou bouton) : pas d'animation d'entrée, la page
    // réapparaît telle qu'on l'avait laissée (sinon elle « scintille »)
    document.documentElement.classList.toggle('nav-pop', navigationType === 'POP');
    if (location.hash) return; // ancre (#faq…) : le navigateur s'en charge

    const samePage = lastPath.current === location.pathname;
    lastPath.current = location.pathname;

    if (navigationType !== 'POP') {
      // Simple changement de filtre sur la même page (?cat=…) : on ne bouge pas
      if (!(navigationType === 'REPLACE' && samePage)) window.scrollTo(0, 0);
      return;
    }

    const target = positions[location.key] ?? 0;
    if (target <= 0) {
      window.scrollTo(0, 0);
      return;
    }

    let cancelled = false;
    let timer = 0;
    const stop = () => { cancelled = true; };
    // L'utilisateur reprend la main : on n'insiste plus
    window.addEventListener('touchstart', stop, { passive: true, once: true });
    window.addEventListener('wheel', stop, { passive: true, once: true });

    const started = performance.now();
    const attempt = () => {
      if (cancelled) return;
      const reachable = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, Math.min(target, Math.max(reachable, 0)));
      // La page n'est pas encore assez longue (liste en chargement) : on réessaie
      if (reachable < target && performance.now() - started < 2500) {
        timer = window.setTimeout(attempt, 60);
      }
    };
    attempt();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener('touchstart', stop);
      window.removeEventListener('wheel', stop);
    };
  }, [location.key, location.hash, location.pathname, navigationType, positions]);

  return null;
};

export default ScrollManager;
