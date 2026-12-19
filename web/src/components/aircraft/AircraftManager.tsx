import { useSyncExternalStore } from "react";
import { world } from "../../scene/world";
import { Aircraft } from "./Aircraft";

/** Renders one Aircraft per actor. It re-renders only when an aircraft appears or disappears. */
export function AircraftManager() {
  const pids = useSyncExternalStore(world.actors.subscribe, world.actors.getPids);
  return <group>{pids.map((pid) => <Aircraft key={pid} pid={pid} />)}</group>;
}
