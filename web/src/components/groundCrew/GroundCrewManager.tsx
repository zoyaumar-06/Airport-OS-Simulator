import { useSyncExternalStore } from "react";
import type { TruckHandle, WorkerHandle } from "../../scene/CrewSystem";
import { world } from "../../scene/world";
import { FuelTruck } from "./FuelTruck";
import { GroundWorker } from "./GroundWorker";

const bindWorker = (i: number) => (h: WorkerHandle) => { world.crew.workers[i].h = h; };
const bindTruck = (i: number) => (h: TruckHandle) => { world.crew.trucks[i].h = h; };
const binders = { w: [0, 1, 2].map(bindWorker), t: [0, 1].map(bindTruck) };   // stable identities

/** One worker per backend crew and one truck per backend fuel truck (counts come from /state). */
export function GroundCrewManager() {
  useSyncExternalStore(world.crew.subscribe, () => world.crew.version);
  const { crewTotal, truckTotal } = world.crew;
  return (
    <group>
      {binders.w.slice(0, crewTotal).map((b, i) => <GroundWorker key={`w${i}`} onReady={b} />)}
      {binders.t.slice(0, truckTotal).map((b, i) => <FuelTruck key={`t${i}`} onReady={b} />)}
    </group>
  );
}
