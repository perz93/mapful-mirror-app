import { useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DisplayedRoute } from '@/hooks/usePageTransition';
import { Map as MapIcon } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';

const HomeFab = ({ location, navigationType, index }: DisplayedRoute) => {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const stack = useRef<string[]>([]);
  const [mapIndex, setMapIndex] = useState(-1);
  const here = location.pathname;

  useLayoutEffect(() => {
    // A cancelled transition can skip a render without skipping a history entry.
    const entries = stack.current;
    if (navigationType === 'PUSH') entries.length = index;
    entries[index] = here;
    setMapIndex(entries.lastIndexOf('/', index));
  }, [here, index, navigationType]);

  if (here === '/' || here === '/auth' || here.startsWith('/legal') || (mapIndex === index - 1 && mapIndex >= 0)) {
    return null;
  }

  const goHome = () => {
    if (mapIndex >= 0) navigate(mapIndex - index);
    else navigate('/', { replace: true });
  };

  return (
    <button
      type="button"
      onClick={goHome}
      aria-label={lang === 'fr' ? 'Retour à la carte' : 'Back to map'}
      className="home-fab map-shadow fixed right-4 z-50 flex size-12 items-center justify-center rounded-full bg-ink text-lime animate-scale-in active:scale-95 transition-transform"
      style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)' }}
    >
      <MapIcon size={20} strokeWidth={1.75} />
    </button>
  );
};

export default HomeFab;
