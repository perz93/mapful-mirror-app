import { useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { PageActiveContext, PageEnteringContext } from '@/hooks/usePageMeta';
import { isStandalone } from './InstallGuide';

const pageSizes = new Map<string, number>();

interface Props<T> {
  items: T[];
  section?: string;
  initial?: number;
  children: (item: T, index: number) => ReactNode;
}

export default function ProgressiveList<T>({ items, section = 'main', initial = 4, children }: Props<T>) {
  const { key } = useLocation();
  const pageKey = `${key}:${section}`;
  // Keep the public site fully indexed. In the app, mount just ahead of scrolling.
  const [limit, setLimit] = useState(() =>
    isStandalone() && 'IntersectionObserver' in window ? pageSizes.get(pageKey) ?? initial : Infinity
  );
  // Keep the first viewport ready. Mount rows below it once the slide ends.
  // History entries always restore the full batch immediately.
  const active = useContext(PageActiveContext);
  const entering = useContext(PageEnteringContext);
  const count = entering ? Math.min(limit, Math.max(3, Math.ceil(initial / 2))) : limit;
  const more = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = more.current;
    if (!target || !active || entering) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const next = limit + 8;
      // Restore enough rows for a deep history entry before restoring its scroll offset.
      pageSizes.set(pageKey, next);
      if (pageSizes.size > 50) pageSizes.delete(pageSizes.keys().next().value);
      setLimit(next);
    }, { root: target.closest('.nav-scroll'), rootMargin: '370px 0px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [active, entering, items.length, limit, pageKey]);

  return (
    <>
      {items.slice(0, count).map(children)}
      {count < items.length && <div ref={more} aria-hidden="true" className="col-span-full h-px" />}
    </>
  );
}
