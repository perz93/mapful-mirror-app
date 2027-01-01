import { memo, startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { Route, Routes, useLocation, useNavigationType, useRoutes, type RouteObject } from 'react-router-dom';
import type { DisplayedRoute } from '@/hooks/usePageTransition';
import { EVENT_CATEGORIES } from '@/lib/eventCategories';
import { BackRequestContext } from '@/hooks/useBackNavigation';
import { PageActiveContext, PageEnteringContext } from '@/hooks/usePageMeta';
import { readStore, writeStore } from '@/lib/navigation';
import Index from '@/pages/Index';
import HomeFab from './HomeFab';
import { RouteSkeleton } from './PageSkeleton';

const lists = new Set(['/evenements', ...EVENT_CATEGORIES.map(category => category.path)]);
const covers = (from: string, to: string) =>
  (lists.has(from) && to.startsWith('/event/')) || (from === '/marketplace' && to.startsWith('/listing/'));

interface Stack {
  top: DisplayedRoute;
  below?: DisplayedRoute;
  motion?: 'enter' | 'leave';
  start?: number;
}

interface NavigationRequest {
  button?: boolean;
  native?: boolean;
  interrupted?: { motion: Stack['motion']; x: number };
}

function move(previous: Stack, next: DisplayedRoute, request: NavigationRequest): Stack {
  const from = previous.top;
  const path = next.location.pathname;
  const oldPath = from.location.pathname;
  if (path === oldPath) {
    const below = previous.below;
    return { top: next, below: below && covers(below.location.pathname, path) ? below : undefined };
  }

  const back = next.navigationType === 'POP' && next.index < from.index;
  const button = request.button && (back || next.navigationType === 'REPLACE');
  const animate = !request.native && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const interrupted = request.interrupted;

  // The map is always the bottom layer, even after a link to directions pushes it.
  if (oldPath !== '/' && (back || button || path === '/')) {
    // The legal aliases use an unguarded <Navigate> when their module loads.
    if (!animate || (back && !button && oldPath.startsWith('/legal'))) return { top: next };
    return {
      top: next, below: from, motion: 'leave',
      start: interrupted?.motion === 'enter' ? interrupted.x : 0,
    };
  }

  // A filter, tab or redirect replaces its entry without stacking a new screen.
  const enter = animate && next.navigationType !== 'REPLACE';
  return {
    top: next,
    below: oldPath !== '/' && (enter || covers(oldPath, path)) ? from : undefined,
    motion: enter ? 'enter' : undefined,
    start: interrupted?.motion === 'leave' ? 1 - interrupted.x : 0,
  };
}

const Page = memo(function Page({ route, routes }: { route: DisplayedRoute; routes: RouteObject[] }) {
  const content = useRoutes(routes, route.location);
  return (
    <Suspense fallback={<RouteSkeleton path={route.location.pathname} />}>
      {content}
    </Suspense>
  );
});

const offsets = new Map(Object.entries(readStore()));

function Screen({ route, routes, motion, active, finish, depth }: {
  route: DisplayedRoute;
  routes: RouteObject[];
  motion?: Stack['motion'];
  active: boolean;
  finish: () => void;
  depth?: 'cover' | 'reveal';
}) {
  const frame = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const lastKey = useRef(route.location.key);
  // Let the compositor start moving the sheet before React lays out the cards.
  const entering = motion === 'enter' && route.navigationType === 'PUSH';
  const [preview, setPreview] = useState(entering && lists.has(route.location.pathname));
  useEffect(() => {
    if (preview) startTransition(() => setPreview(false));
  }, [preview]);

  useLayoutEffect(() => {
    // The departing surface catches taps only where it still covers the page.
    frame.current!.inert = !active && motion !== 'leave';
    scroller.current!.inert = !active;
  }, [active, motion]);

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
      data-depth={depth}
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
            ) : (
              <PageEnteringContext.Provider value={entering}>
                <Page route={route} routes={routes} />
              </PageEnteringContext.Provider>
            )}
          </PageActiveContext.Provider>
        </div>
      </div>
    </div>
  );
}

export default function NavigationStack({ routes }: { routes: RouteObject[] }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const request = useRef<NavigationRequest>({});
  const requestBack = useCallback(() => { request.current.button = true; }, []);
  const [stack, setStack] = useState<Stack>(() => ({
    top: { location, navigationType, index: window.history.state?.idx ?? 0 },
  }));

  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    const onPop = (event: PopStateEvent) => {
      request.current.native = !!event.hasUAVisualTransition;
      if (request.current.native) return;
      const moving = document.querySelector<HTMLElement>('.nav-screen[data-motion]');
      if (moving) {
        const { left, width } = moving.getBoundingClientRect();
        if (width) request.current.interrupted = {
          motion: moving.dataset.motion === 'enter' ? 'enter' : 'leave',
          x: Math.min(1, Math.max(0, left / width)),
        };
      }
    };
    window.addEventListener('popstate', onPop, true);
    return () => window.removeEventListener('popstate', onPop, true);
  }, []);

  useLayoutEffect(() => {
    request.current = {};
    document.documentElement.classList.toggle('nav-pop', navigationType === 'POP');
  }, [location.key, navigationType]);

  if (stack.top.location.key !== location.key) {
    const next = { location, navigationType, index: window.history.state?.idx ?? 0 };
    setStack(move(stack, next, request.current));
  }

  const { top, below, motion, start } = stack;
  const finish = useCallback(() => setStack(current => {
    if (stack !== current) return current;
    // Only list/detail pairs stay mounted after the animation.
    const retain = motion === 'enter' && below && covers(below.location.pathname, top.location.pathname);
    return { top, below: retain ? below : undefined };
  }), [stack, top, below, motion]);
  useLayoutEffect(() => {
    if (!motion) return;
    // animationend may be skipped if the OS changes the motion preference mid-flight.
    const timer = window.setTimeout(finish, 600);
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
  const depth = motion === 'enter' ? 'cover' : motion === 'leave' ? 'reveal' : undefined;
  const mapVisible = home || (motion === 'enter' && !below);
  return (
    <BackRequestContext.Provider value={requestBack}>
      <div className="contents" style={start ? { '--slide-start': start } as CSSProperties : undefined}>
        <Routes location="/">
          <Route path="/" element={<Index active={home} visible={mapVisible} depth={mapVisible ? depth : undefined} />} />
        </Routes>
        {screens.map(route => {
          if (!route || route.location.pathname === '/') return null;
          const active = route === top;
          const moving = active ? motion !== 'leave' : motion === 'leave';
          return <Screen key={route.location.pathname} route={route} routes={routes} active={active}
            motion={moving ? motion : undefined} depth={moving ? undefined : depth} finish={finish} />;
        })}
        <HomeFab {...top} />
      </div>
    </BackRequestContext.Provider>
  );
}
