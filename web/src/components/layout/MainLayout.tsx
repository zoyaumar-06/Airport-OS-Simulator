import { useCallback, useEffect, useState } from "react";
import { setPlaying, store } from "../../store/simulationStore";
import { EventHistory } from "../activity/EventHistory";
import { AircraftInspector } from "../aircraft/AircraftInspector";
import { AirportScene } from "../airport/AirportScene";
import { SideDrawer } from "../dashboard/SideDrawer";
import { DeadlockCard } from "../deadlock/DeadlockCard";
import { PresentationOverlay } from "../presentation/PresentationOverlay";
import { BottomActivityPanel } from "./BottomActivityPanel";
import { DisconnectedBanner, StageOverlay } from "./StageOverlay";
import { TopBar } from "./TopBar";

/** Top bar, 3D stage with floating cards, side drawer and the fixed-height activity panel. */
export function MainLayout() {
  const [history, setHistory] = useState(false);
  const toggle = useCallback(() => setHistory((h) => !h), []);
  useEffect(() => {                                        // Space = play / pause
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement).closest("input, button, textarea")) return;
      e.preventDefault();
      const s = store.get();
      if (s.connected && !s.snap?.finished) void setPlaying(!s.playing);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="app">
      <TopBar />
      <main className="mid">
        <div className="stage">
          <AirportScene />
          <StageOverlay />
          <div className="leftStack"><DeadlockCard /><AircraftInspector /></div>
          <PresentationOverlay />
          {history && <EventHistory onClose={toggle} />}
          <DisconnectedBanner />
        </div>
        <SideDrawer />
      </main>
      <BottomActivityPanel history={history} onHistory={toggle} />
    </div>
  );
}
