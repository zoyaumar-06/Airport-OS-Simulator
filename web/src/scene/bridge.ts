import { store } from "../store/simulationStore";
import type { Snapshot } from "../types/simulation";
import { world } from "./world";

// Feeds each new backend snapshot to the animation systems the moment it arrives,
// before any React component reads it (this subscriber is registered first).
let last: Snapshot | null = null;
store.subscribe(() => {
  const snap = store.get().snap;
  if (!snap || snap === last) return;
  const joinedMidRun = snap.generation !== last?.generation && snap.tick > 0;
  last = snap;
  world.actors.sync(snap); world.crew.sync(snap);
  if (joinedMidRun)                          // page opened during a run: fast-forward so everyone is already in place
    for (let i = 0; i < 240; i++) { world.actors.update(0.05, 1); world.crew.update(0.05, 1, world.actors); }
});
