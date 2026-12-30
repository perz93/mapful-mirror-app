import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, matchRoutes, useRoutes } from "react-router-dom";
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
import { CategoryPageSkeleton, EventDetailsSkeleton } from "@/components/PageSkeleton";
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
const allEventsPage = page("/evenements", () => import("./pages/AllEvents"));

const routes = [
  { path: "/", element: null },
  page("/concerts", () => import("./pages/Concerts")),
  page("/sports", () => import("./pages/Sports")),
  { path: "/food", element: <Navigate to="/brunch" replace /> },
  { path: "/arts", element: <Navigate to="/exhibitions" replace /> },
  { path: "/meetups", element: <Navigate to="/conferences" replace /> },
  page("/soirees", () => import("./pages/Nightlife")),
  allEventsPage,
  page("/famille", () => import("./pages/Family")),
  page("/conferences", () => import("./pages/Conferences")),
  page("/workshops", () => import("./pages/Workshops")),
  page("/festivals", () => import("./pages/Festivals")),
  page("/shows", () => import("./pages/Shows")),
  page("/exhibitions", () => import("./pages/Exhibitions")),
  page("/brunch", () => import("./pages/Brunch")),
  page("/religious", () => import("./pages/Religious")),
  page("/autres", () => import("./pages/Other")),
  eventPage,
  page("/my-account", () => import("./pages/MyAccount")),
  page("/create-event", () => import("./pages/CreateEvent")),
  page("/manage-events", () => import("./pages/ManageEvents")),
  page("/edit-event/:id", () => import("./pages/EditEvent")),
  page("/settings", () => import("./pages/Settings")),
  page("/auth", () => import("./pages/Auth")),
  page("/marketplace", () => import("./pages/Marketplace")),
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

  const shown = usePageTransition();
  const path = shown.location.pathname;
  const content = useRoutes(routes, shown.location);
  const home = path === "/";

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
    // Only warm the two common destinations from the installed map.
    const warm = () => {
      void allEventsPage.preload().catch(() => {});
      void eventPage.preload().catch(() => {});
    };
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(warm, { timeout: 2500 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm, 1200);
    return () => window.clearTimeout(id);
  }, [home]);

  return (
    <>
      <ScrollManager location={shown.location} navigationType={shown.navigationType} />
      {/* Keep the map in a stable router context so navigation never rebuilds Leaflet. */}
      <Routes location="/">
        <Route path="/" element={<Index active={home} />} />
      </Routes>
      <Suspense fallback={path.startsWith("/event/") ? <EventDetailsSkeleton /> : <CategoryPageSkeleton />}>
        {content}
      </Suspense>
      <HomeFab {...shown} />
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <Sonner />
    <BrowserRouter future={{ v7_startTransition: true }}>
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
