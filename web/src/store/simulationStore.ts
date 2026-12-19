import { exec, getState } from "../services/simulationApi";
import type { Flight, SimEvent, Snapshot } from "../types/simulation";
import { createStore } from "./createStore";

export type Quality = "low" | "medium" | "high";

interface SimState {
  snap: Snapshot | null;
  flightMap: Map<number, Flight>;
  connected: boolean;
  error: string | null;
  events: SimEvent[];                 // oldest first, ordered by seq
  playing: boolean;
  speed: number;                      // 0.5, 1, 2, 4, 8
  selectedPid: number | null;
  selectedSeq: number | null;         // event chosen in the activity panel
  highlight: { pid: number; runway: number; until: number } | null;
  quality: Quality;
  presentation: { on: boolean; paused: boolean; seq: number | null };
  scenario: string | null;            // last scenario loaded from this page, only for the top-bar label
  shellOut: string;
  cameraPreset: { name: string; n: number };
}

const params = new URLSearchParams(location.search);
export const store = createStore<SimState>({
  snap: null, flightMap: new Map(), connected: false, error: null, events: [],
  playing: false, speed: 1, selectedPid: null, selectedSeq: null, highlight: null,
  quality: (params.get("quality") as Quality) || "medium",
  presentation: { on: false, paused: false, seq: null },
  scenario: null,
  shellOut: "Type help and press Enter, or use the buttons.", cameraPreset: { name: "overview", n: 0 },
});

/** Mutable, per-frame data kept out of React state. */
export const clock = { activeUntil: 0 };               // animation runs until this timestamp (ms)
export const finalOf = new Map<number, string>();      // pid -> final event type (flight_completed, ...)
export const BASE_TICK_MS = 1000;                      // one tick per second at 1x speed

let lastSeq = 0, lastGen = -1;

/** Fetches /state and merges the new events. Calls queue up so an older reply can never overwrite a newer one. */
let chain: Promise<Snapshot | null> = Promise.resolve(null);
export function refresh(): Promise<Snapshot | null> { return (chain = chain.then(fetchState)); }

async function fetchState(): Promise<Snapshot | null> {
  try {
    let snap = await getState(lastSeq);
    if (snap.generation !== lastGen || snap.eventSeq < lastSeq) {        // a new run began
      lastGen = snap.generation; lastSeq = 0; finalOf.clear();
      store.set({ events: [], selectedSeq: null, selectedPid: null, highlight: null });
      snap = await getState(0);
    }
    const fresh = snap.events.filter((e) => e.seq > lastSeq);
    lastSeq = snap.eventSeq;
    let highlight = store.get().highlight;
    for (const e of fresh) {
      if (["flight_completed", "flight_diverted", "flight_killed"].includes(e.type)) finalOf.set(e.pid, e.type);
      if (e.type === "scheduler_selected") highlight = { pid: e.pid, runway: e.runway, until: performance.now() + 1800 };
    }
    store.set((s) => ({
      snap, flightMap: new Map(snap.flights.map((f) => [f.pid, f])), connected: true, error: null,
      events: fresh.length ? [...s.events, ...fresh].slice(-3000) : s.events, highlight,
    }));
    return snap;
  } catch (e) {
    store.set({ connected: false, error: String(e), playing: false });
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let loopId = 0;

/** One tick: the backend advances only when we send "run 1". */
async function tickOnce(): Promise<boolean> {
  clock.activeUntil = performance.now() + BASE_TICK_MS / store.get().speed + 80;
  try { await exec("run 1"); } catch (e) { store.set({ connected: false, error: String(e), playing: false }); return false; }
  const snap = await refresh();
  return !!snap;
}

export async function setPlaying(on: boolean) {
  store.set({ playing: on });
  if (!on) return;
  const id = ++loopId;
  while (store.get().playing && id === loopId) {
    const t0 = performance.now();
    if (!(await tickOnce())) break;
    if (store.get().snap?.finished) { store.set({ playing: false }); break; }
    await sleep(Math.max(0, BASE_TICK_MS / store.get().speed - (performance.now() - t0)));
  }
}
export async function stepOnce() { if (!store.get().playing) { await tickOnce(); } }

let busy = 0;                                           // commands in flight; the server answers one request at a time
/** Sends a shell command, shows its output, and refreshes the state. */
export async function command(cmd: string): Promise<string> {
  busy++;
  store.set({ shellOut: `Running ${cmd} ...` });
  try {
    const out = await exec(cmd);
    store.set({ shellOut: out || "(no output)" });
    if (/^scenario /.test(cmd) && !/^unknown/.test(out)) store.set({ scenario: cmd.slice(9) });
    else if (/^(reset|workload)\b/.test(cmd)) store.set({ scenario: null });
    await refresh();
    return out;
  } catch (e) {
    store.set({ connected: false, error: String(e), shellOut: "Cannot reach the backend: " + e });
    return "";
  } finally { busy--; }
}

export const setSpeed = (speed: number) => store.set({ speed });
export const selectFlight = (pid: number | null) => store.set({ selectedPid: pid });
export const selectEvent = (seq: number | null) => {
  const ev = seq == null ? null : store.get().events.find((e) => e.seq === seq);
  store.set({ selectedSeq: seq, selectedPid: ev && ev.pid >= 0 ? ev.pid : store.get().selectedPid,
              highlight: ev && ev.pid >= 0 ? { pid: ev.pid, runway: ev.runway, until: performance.now() + 2500 } : store.get().highlight });
};
/** Runs several commands in order, then optionally starts playing. Used by the one-click demos. */
export async function runDemo(cmds: string[], play = true) {
  store.set({ playing: false });
  for (const c of cmds) await command(c);
  if (play && store.get().connected) void setPlaying(true);
}
export const setQuality = (quality: Quality) => store.set({ quality });
export const setPresentation = (p: Partial<SimState["presentation"]>) =>
  store.set((s) => ({ presentation: { ...s.presentation, ...p } }));
export const resetCamera = () => store.set((s) => ({ cameraPreset: { name: "overview", n: s.cameraPreset.n + 1 } }));
export const setCameraPreset = (name: string) => store.set((s) => ({ cameraPreset: { name, n: s.cameraPreset.n + 1 } }));

// While paused, keep checking the backend so a disconnect (or a shell command) shows up.
setInterval(() => { if (!store.get().playing && !busy) void refresh(); }, 2500);
void refresh().then(() => {                             // ?play=1&speed=4 starts the run automatically
  if (params.get("speed")) setSpeed(Number(params.get("speed")));
  if (params.get("play")) void setPlaying(true);
});
