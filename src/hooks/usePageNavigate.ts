import { useCallback, useContext, useLayoutEffect, useRef } from 'react';
import { useNavigate, type NavigateOptions, type To } from 'react-router-dom';
import { PageActiveContext } from './usePageMeta';

// An outgoing form can still finish a request while the next screen slides in.
export function usePageNavigate() {
  const navigate = useNavigate();
  const active = useContext(PageActiveContext);
  const isCurrent = useRef(false);

  useLayoutEffect(() => {
    isCurrent.current = active;
    return () => { isCurrent.current = false; };
  }, [active]);

  return useCallback((to: To, options?: NavigateOptions) => {
    if (isCurrent.current) navigate(to, options);
  }, [navigate]);
}
