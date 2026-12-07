import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType, type Location, type NavigationType } from 'react-router-dom';

/**
 * Transitions de page façon iOS (comme les apps natives) :
 * - aller : la nouvelle page glisse depuis la droite par-dessus l'ancienne ;
 * - retour (bouton) : la page part vers la droite et dévoile la précédente.
 *
 * Le navigateur photographie l'écran actuel puis anime vers le nouveau
 * (View Transitions). Sans cette fonction (anciens iPhone), rien ne change.
 * Le glissement depuis le bord est déjà animé par l'iPhone : on n'ajoute rien.
 */
export interface DisplayedRoute {
  location: Location;
  navigationType: NavigationType;
}

type VTDocument = Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };

const supportsVT = typeof document !== 'undefined' && typeof (document as VTDocument).startViewTransition === 'function';
if (supportsVT) document.documentElement.classList.add('has-vt');

// Retour fait par l'iPhone lui-même (glissement) : déjà animé par le système
let systemAnimated = false;
if (typeof window !== 'undefined') {
  window.addEventListener('popstate', (e) => {
    systemAnimated = !!(e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition;
  }, true);
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const usePageTransition = (): DisplayedRoute => {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState<DisplayedRoute>({ location, navigationType });

  useLayoutEffect(() => {
    if (location.key === shown.location.key) return;
    const next = { location, navigationType };
    const fromSystem = systemAnimated;
    systemAnimated = false;
    const animate =
      supportsVT &&
      !fromSystem &&
      navigationType !== 'REPLACE' && // filtres, puces de catégorie : pas de glissement
      location.pathname !== shown.location.pathname &&
      !reducedMotion();
    if (!animate) {
      setShown(next);
      return;
    }
    const root = document.documentElement;
    root.dataset.nav = navigationType === 'POP' ? 'back' : 'forward';
    try {
      const vt = (document as VTDocument).startViewTransition!(() => {
        flushSync(() => setShown(next));
      });
      vt.finished.finally(() => { delete root.dataset.nav; });
    } catch {
      delete root.dataset.nav;
      setShown(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  return shown;
};
