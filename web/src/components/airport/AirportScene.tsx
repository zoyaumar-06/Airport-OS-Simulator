import { Canvas, useFrame } from "@react-three/fiber";
import { AircraftManager } from "../aircraft/AircraftManager";
import { GroundCrewManager } from "../groundCrew/GroundCrewManager";
import { world } from "../../scene/world";
import { clock, selectFlight, store } from "../../store/simulationStore";
import { AirportEnvironment } from "./AirportEnvironment";
import { CameraRig, PRESETS } from "./CameraRig";

/** The single per-frame update: advances aircraft and crew. Animation runs only while the sim plays (or just stepped). */
function SimDriver() {
  useFrame((_, delta) => {
    const s = store.get();
    // a finished run keeps animating so the last planes can taxi in or fly away
    const active = s.playing || s.snap?.finished || performance.now() < clock.activeUntil;
    const dt = Math.min(delta, 0.1), ts = active ? s.speed : 0;
    world.actors.update(dt, ts);
    world.crew.update(dt, ts, world.actors);
  });
  return null;
}

export function AirportScene() {
  const quality = store.useSel((s) => s.quality);
  return (
    <Canvas key={quality} flat shadows={quality === "low" ? false : "percentage"} dpr={quality === "low" ? 1 : [1, 1.75]}
      camera={{ position: PRESETS.overview.pos, fov: 32, near: 1, far: 700 }}
      gl={{ antialias: quality !== "low", powerPreference: "high-performance" }}
      onPointerMissed={() => selectFlight(null)}>
      <SimDriver />
      <AirportEnvironment quality={quality} />
      <AircraftManager />
      <GroundCrewManager />
      <CameraRig />
    </Canvas>
  );
}
