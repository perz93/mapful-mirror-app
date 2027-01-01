import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, matchRoutes, useLocation, useRoutes } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { SearchProvider } from "@/contexts/SearchContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import NotificationPrompt from "@/components/NotificationPrompt";
import InstallGuide, { isStandalone } from "@/components/InstallGuide";
import UpdateBanner from "@/components/UpdateBanner";
import ScrollManager from "@/components/ScrollManager";
import HomeFab from "@/components/HomeFab";
import SplashScreenWrapper from "@/components/SplashScreen";
import { useStatusBarColor } from "@/hooks/useStatusBarColor";
import { usePWATheme } from "@/hooks/usePWATheme";
import { useProximityNotifications } from "@/hooks/useProximityNotifications";
import { useNotificationSync } from "@/hooks/useNotificationInbox";
import Index from "./pages/Index";
import Concerts from "./pages/Concerts";
import Sports from "./pages/Sports";
import Nightlife from "./pages/Nightlife";
import AllEvents from "./pages/AllEvents";
import Family from "./pages/Family";
import Conferences from "./pages/Conferences";
import Workshops from "./pages/Workshops";
import Festivals from "./pages/Festivals";
import Shows from "./pages/Shows";
import Exhibitions from "./pages/Exhibitions";
import Brunch from "./pages/Brunch";
import Religious from "./pages/Religious";
import Other from "./pages/Other";
import NavigationStack from "@/components/NavigationStack";
import { RouteSkeleton } from "@/components/PageSkeleton";
import { usePageTransition } from "@/hooks/usePageTransition";

type PageModule = { default: ComponentType };

const page = (path: string, load: () => Promise<PageModule>) => {
  let loaded: ComponentType | undefined;
  let pending: Promise<PageModule> | undefined;
  const preload = () => pending ??= load().then((module) => {
    loaded = module.default;
    return module;
  }).catch((error) => {
    pending = undefined;
    throw error;
  });
  const Lazy = lazy(preload);
  const Page = () => {
    // Freeze the choice on mount so a completed import never remounts a form.
    const [Component] = useState<ComponentType>(() => loaded ?? Lazy);
    return <Component />;
  };
  return { path, element: <Page />, preload };
};

const eventPage = page("/event/:id", () => import("./pages/EventDetails"));
const marketplacePage = page("/marketplace", () => import("./pages/Marketplace"));

const routes = [
  { path: "/", element: null },
  { path: "/concerts", element: <Concerts /> },
  { path: "/sports", element: <Sports /> },
  { path: "/food", element: <Navigate to="/brunch" replace /> },
  { path: "/arts", element: <Navigate to="/exhibitions" replace /> },
  { path: "/meetups", element: <Navigate to="/conferences" replace /> },
  { path: "/soirees", element: <Nightlife /> },
  { path: "/evenements", element: <AllEvents /> },
  { path: "/famille", element: <Family /> },
  { path: "/conferences", element: <Conferences /> },
  { path: "/workshops", element: <Workshops /> },
  { path: "/festivals", element: <Festivals /> },
  { path: "/shows", element: <Shows /> },
  { path: "/exhibitions", element: <Exhibitions /> },
  { path: "/brunch", element: <Brunch /> },
  { path: "/religious", element: <Religious /> },
  { path: "/autres", element: <Other /> },
  eventPage,
  page("/my-account", () => import("./pages/MyAccount")),
  page("/create-event", () => import("./pages/CreateEvent")),
  page("/manage-events", () => import("./pages/ManageEvents")),
  page("/edit-event/:id", () => import("./pages/EditEvent")),
  page("/settings", () => import("./pages/Settings")),
  page("/auth", () => import("./pages/Auth")),
  marketplacePage,
  page("/create-listing", () => import("./pages/CreateListing")),
  page("/edit-listing/:id", () => import("./pages/EditListing")),
  page("/listing/:id", () => import("./pages/ListingDetails")),
  page("/u/:id", () => import("./pages/PublicProfile")),
  page("/notifications", () => import("./pages/Notifications")),
  page("/legal/:doc", () => import("./pages/Legal")),
  { path: "/legal", element: <Navigate to="/legal/mentions" replace /> },
  page("*", () => import("./pages/NotFound")),
];

const warmPage = (pathname: string) => {
  const route = matchRoutes(routes, pathname)?.[0]?.route;
  if (route && "preload" in route) void route.preload().catch(() => {});
};

const queryClient = new QueryClient();

const AppContent = () => {
  useStatusBarColor();
  usePWATheme();
  useProximityNotifications();
  useNotificationSync();

  const home = useLocation().pathname === "/";

  useEffect(() => {
    const warmLink = (event: Event) => {
      const link = event.target instanceof Element && event.target.closest("a[href]");
      if (link instanceof HTMLAnchorElement && link.origin === window.location.origin) warmPage(link.pathname);
    };
    document.addEventListener("pointerdown", warmLink, true);
    document.addEventListener("focusin", warmLink);
    return () => {
      document.removeEventListener("pointerdown", warmLink, true);
      document.removeEventListener("focusin", warmLink);
    };
  }, []);

  useEffect(() => {
    if (!home || !isStandalone()) return;
    const warm = () => {
      void eventPage.preload().catch(() => {});
      void marketplacePage.preload().catch(() => {});
    };
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(id);
  }, [home]);

  return isStandalone() ? <NavigationStack routes={routes} /> : <WebPages />;
};

const WebPages = () => {
  const shown = usePageTransition();
  const path = shown.location.pathname;
  const content = useRoutes(routes, shown.location);
  return (
    <>
      <ScrollManager location={shown.location} navigationType={shown.navigationType} />
      {path === "/" && <Index active />}
      <Suspense fallback={<RouteSkeleton path={path} />}>
        {content}
      </Suspense>
      <HomeFab {...shown} />
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <Sonner />
    <BrowserRouter future={{ v7_startTransition: !isStandalone() }}>
      <LanguageProvider>
      <AuthProvider>
        <SearchProvider>
          <NotificationProvider>
            <SplashScreenWrapper>
              <UpdateBanner />
              <NotificationPrompt />
              <InstallGuide />
              <AppContent />
            </SplashScreenWrapper>
          </NotificationProvider>
        </SearchProvider>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
