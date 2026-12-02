import { useEffect } from 'react';

const SPLASH_SHOWN_KEY = 'splash_shown_session';
/** Splash quasi supprimé : il ne reste que le temps du chargement de l'app,
 *  plus un instant pour éviter un flash. */
const MIN_SPLASH_MS = 0;
const MIN_AFTER_READY_MS = 120;

const SplashScreenWrapper = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    const splash = document.getElementById('instant-splash');
    // Fond noir le temps du splash (barre d'état comprise), puis fond normal
    const endSplash = () => document.documentElement.classList.remove('splashing');
    if (!splash) { endSplash(); return; }

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    const alreadyShown = sessionStorage.getItem(SPLASH_SHOWN_KEY);

    if (!isStandalone || alreadyShown) {
      splash.remove();
      endSplash();
      return;
    }

    sessionStorage.setItem(SPLASH_SHOWN_KEY, 'true');
    // L'app est déjà affichée sous le splash : quand il glisse, on la voit
    // directement (avant, elle restait invisible et laissait un écran noir).
    // Le temps compte depuis l'ouverture, pas depuis la fin du chargement,
    // sinon l'attente s'ajoutait au chargement sur les téléphones lents.
    const wait = Math.max(MIN_AFTER_READY_MS, MIN_SPLASH_MS - performance.now());
    let removeTimer = 0;
    const slideTimer = window.setTimeout(() => {
      endSplash();
      // Sortie : simple fondu, l'app apparaît derrière
      splash.style.opacity = '0';
      removeTimer = window.setTimeout(() => splash.remove(), 300);
    }, wait);
    return () => {
      window.clearTimeout(slideTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  return <>{children}</>;
};

export default SplashScreenWrapper;
