import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import MapView from "@/components/MapView";
import MapControls from "@/components/MapControls";
import EventCard from "@/components/EventCard";
import BottomNavigation from "@/components/BottomNavigation";
import TopMenu from "@/components/TopMenu";
import Landing from "@/pages/Landing";
import { isStandalone } from "@/components/InstallGuide";

// Navigateur : page vitrine qui pousse à installer. App installée : la carte.
const Index = ({ active, visible = active }: { active: boolean; visible?: boolean }) => {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (root.current) root.current.inert = !active;
  }, [active]);
  const [visited, setVisited] = useState(active);
  useEffect(() => {
    if (active) setVisited(true);
  }, [active]);

  if (!isStandalone()) return active ? <Landing /> : null;
  if (!active && !visited) return null;

  return (
    <div
      ref={root}
      aria-hidden={!active}
      className={`mx-auto flex h-screen max-w-md flex-col overflow-hidden bg-background ${
        visible ? "relative isolate" : "invisible pointer-events-none fixed inset-0 isolate"
      }`}
    >
      <MapContent visible={visible} />
    </div>
  );
};

const MapContent = memo(function MapContent({ visible }: { visible: boolean }) {
  return (
    <>
      <div className="relative flex-1 overflow-hidden">
        <div className="h-full w-full">
          <MapView active={visible} />
        </div>
        {visible && (
          <>
            <TopMenu />
            <MapControls />
            <EventCard />
          </>
        )}
      </div>
      {visible && <BottomNavigation className="my-0 py-0 pb-0 pt-[4px]" />}
    </>
  );
});

export default Index;
