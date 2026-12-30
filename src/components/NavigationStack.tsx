import { memo, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigationType, useRoutes, type RouteObject } from 'react-router-dom';
import type { DisplayedRoute } from '@/hooks/usePageTransition';
import { EVENT_CATEGORIES } from '@/lib/eventCategories';
import { PageActiveContext } from '@/hooks/usePageMeta';
import { readStore, writeStore } from '@/lib/navigation';
import Index from '@/pages/Index';
import HomeFab from './HomeFab';
import { CategoryPageSkeleton, EventDetailsSkeleton } from './PageSkeleton';

const lists = new Set(['/evenements', ...EVENT_CATEGORIES.map(category => category.path)]);
const covers = (from: string, to: string) =>
  (lists.has(from) && to.startsWith('/event/')) || (from === '/marketplace' && to.startsWith('/listing/'));

const canLeave = (path: string) =>
  lists.has(path) || path === '/marketplace' || path.startsWith('/event/') || path.startsWith('/listing/');

interface Stack {
  top: DisplayedRoute;
  below?: DisplayedRoute;
  motion?: 'enter' | 'leave' | 'appear';
}

function move(previous: Stack, next: DisplayedRoute, native: boolean): Stack {
  const from = previous.top;
  const path = next.location.pathname;
  const oldPath = from.location.pathname;
  if (path === oldPath) return { top: next, below: previous.motion === 'leave' ? undefined : previous.below };

  const animate = !native && next.navigationType !== 'REPLACE' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const back = next.navigationType === 'POP' && next.index < from.index;
  if (back && animate && canLeave(oldPath) && (path === '/' || covers(path, oldPath))) {
    return { top: next, below: from, motion: 'leave' };
  }
  const slide = oldPath === '/' || covers(oldPath, path);
  return {
    top: next,
    below: covers(oldPath, path) ? from : undefined,
    motion: animate && path !== '/' ? (slide ? 'enter' : 'appear') : undefined,
  };
}

const Page = memo(function Page({ route, routes }: { route: DisplayedRoute; routes: RouteObject[] }) {
  const content = useRoutes(routes, route.location);
  return (
    <Suspense fallback={route.location.pathname.startsWith('/event/') ? <EventDetailsSkeleton /> : <CategoryPageSkeleton />}>
      {content}
    </Suspense>
  );
});

const offsets = new Map(Object.entries(readStore()));

function Screen({ route, routes, motion, active, finish }: {
  route: DisplayedRoute;
  routes: RouteObject[];
  motion?: Stack['motion'];
  active: boolean;
  finish: () => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const lastKey = useRef(route.location.key);
  // Let the compositor start moving the sheet before React lays out the cards.
  const [preview, setPreview] = useState(
    motion === 'enter' && route.navigationType === 'PUSH' && lists.has(route.location.pathname)
  );
  useEffect(() => {
    if (preview) startTransition(() => setPreview(false));
  }, [preview]);

  useLayoutEffect(() => {
    frame.current!.inert = !active;
  }, [active]);

  useLayoutEffect(() => {
    const el = scroller.current!;
    const key = route.location.key;
    const changed = lastKey.current !== key;
    lastKey.current = key;
    const target = route.navigationType === 'POP' ? offsets.get(key) ?? 0 : 0;
    let observer: ResizeObserver | undefined;
    if (target) {
      const restore = () => {
        el.scrollTop = target;
        if (el.scrollTop >= target - 1) observer?.disconnect();
      };
      observer = new ResizeObserver(restore);
      observer.observe(el.firstElementChild!);
      restore();
    } else if (changed && route.navigationType !== 'REPLACE') {
      el.scrollTop = 0;
    }
    const stop = () => observer?.disconnect();
    const timer = observer ? window.setTimeout(stop, 2500) : undefined;
    const remember = () => {
      offsets.set(key, el.scrollTop);
      if (offsets.size > 50) offsets.delete(offsets.keys().next().value);
    };
    window.addEventListener('pagehide', remember);
    el.addEventListener('touchstart', stop, { passive: true });
    el.addEventListener('wheel', stop, { passive: true });
    return () => {
      stop();
      window.clearTimeout(timer);
      window.removeEventListener('pagehide', remember);
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('wheel', stop);
      remember();
    };
  }, [route.location.key, route.navigationType]);

  return (
    <div ref={frame} className="nav-screen" data-motion={motion} data-active={active}
      aria-hidden={!active}
      onAnimationEnd={event => {
        if (motion && event.target === event.currentTarget) finish();
      }}>
      <div className="nav-scroll" ref={scroller}>
        <div>
          <PageActiveContext.Provider value={active}>
            {preview ? (
              <div aria-hidden className="mx-auto max-w-md p-4" style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}>
                <div className="size-12 rounded-full bg-parchment" />
                <div className="mt-12 h-10 w-2/3 rounded-xl skeleton" />
                <div className="mt-6 h-12 rounded-full bg-parchment" />
                <div className="mt-8 h-64 rounded-[26px] bg-parchment" />
                <div className="mt-4 h-64 rounded-[26px] bg-parchment" />
              </div>
            ) : <Page route={route} routes={routes} />}
          </PageActiveContext.Provider>
        </div>
      </div>
    </div>
  );
}

export default function NavigationStack({ routes }: { routes: RouteObject[] }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const native = useRef(false);
  const [stack, setStack] = useState<Stack>(() => ({
    top: { location, navigationType, index: window.history.state?.idx ?? 0 },
  }));

  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    const onPop = (event: PopStateEvent) => {
      native.current = !!event.hasUAVisualTransition;
      const entering = document.querySelector<HTMLElement>('.nav-screen[data-motion="enter"]');
      if (entering) entering.style.setProperty('--exit-x', entering.getBoundingClientRect().left + 'px');
    };
    window.addEventListener('popstate', onPop, true);
    return () => window.removeEventListener('popstate', onPop, true);
  }, []);

  useLayoutEffect(() => {
    native.current = false;
    document.documentElement.classList.toggle('nav-pop', navigationType === 'POP');
  }, [location.key, navigationType]);

  if (stack.top.location.key !== location.key) {
    const next = { location, navigationType, index: window.history.state?.idx ?? 0 };
    setStack(move(stack, next, navigationType === 'POP' && native.current));
  }

  const { top, below, motion } = stack;
  const finish = useCallback(() => setStack(current => {
    if (stack !== current) return current;
    return { top, below: motion === 'leave' ? undefined : below };
  }), [stack, top, below, motion]);
  useLayoutEffect(() => {
    if (!motion) return;
    // animationend may be skipped if the OS changes the motion preference mid-flight.
    const timer = window.setTimeout(finish, 450);
    return () => window.clearTimeout(timer);
  }, [finish, motion]);

  useLayoutEffect(() => {
    const persist = () => writeStore(Object.fromEntries(offsets));
    window.addEventListener('pagehide', persist);
    return () => window.removeEventListener('pagehide', persist);
  }, [top, below]);

  const home = top.location.pathname === '/';
  // Moving a live scroller to a new DOM position resets scrollTop in some browsers.
  const screens = motion === 'leave' ? [top, below] : [below, top];
  const mapVisible = home || (motion === 'enter' && !below);
  return (
    <>
      <Routes location="/">
        <Route path="/" element={<Index active={home} visible={mapVisible} />} />
      </Routes>
      {screens.map(route => {
        if (!route || route.location.pathname === '/') return null;
        const active = route === top;
        const moving = active ? motion !== 'leave' : motion === 'leave';
        return <Screen key={route.location.pathname} route={route} routes={routes} active={active}
          motion={moving ? motion : undefined} finish={finish} />;
      })}
      <HomeFab {...top} />
    </>
  );
}
