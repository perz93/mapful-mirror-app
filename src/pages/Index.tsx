import { useEffect, useState } from "react";
import MapView from "@/components/MapView";
import MapControls from "@/components/MapControls";
import EventCard from "@/components/EventCard";
import BottomNavigation from "@/components/BottomNavigation";
import TopMenu from "@/components/TopMenu";
import Landing from "@/pages/Landing";
import { isStandalone } from "@/components/InstallGuide";

// Navigateur : page vitrine qui pousse à installer. App installée : la carte.
const Index = ({ active }: { active: boolean }) => {
  const [visited, setVisited] = useState(active);
  useEffect(() => {
    if (active) setVisited(true);
  }, [active]);

  if (!isStandalone()) return active ? <Landing /> : null;
  if (!active && !visited) return null;

  return (
    <div
      aria-hidden={!active}
      className={`mx-auto flex h-screen max-w-md flex-col overflow-hidden bg-background ${
        active ? "relative" : "invisible pointer-events-none fixed inset-0"
      }`}
    >
      <div className="relative flex-1 overflow-hidden">
        <div className="h-full w-full page-enter">
          <MapView active={active} />
        </div>
        {active && (
          <>
            <TopMenu />
            <MapControls />
            <EventCard />
          </>
        )}
      </div>
      {active && <BottomNavigation className="my-0 py-0 pb-0 pt-[4px]" />}
    </div>
  );
};

export default Index;
