import { createContext, useContext } from 'react';
import { useNavigate, type To } from 'react-router-dom';

export const BackRequestContext = createContext<(() => void) | null>(null);

type BackTarget = { fallback?: To } | { destination: To | number };

export function useBackNavigation(target: BackTarget = {}) {
  const navigate = useNavigate();
  const request = useContext(BackRequestContext);
  return () => {
    request?.();
    if ('destination' in target) {
      if (typeof target.destination === 'number') navigate(target.destination);
      else navigate(target.destination, { replace: true, state: { returning: true } });
    } else if (window.history.state?.idx > 0 || (!request && !target.fallback)) {
      navigate(-1);
    } else {
      navigate(target.fallback ?? '/', { replace: true, state: { returning: true } });
    }
  };
}
