import * as THREE from "three";
import { finalOf } from "../store/simulationStore";
import type { Flight, Snapshot } from "../types/simulation";
import { DEP_QUEUE, GATE_X, HOLD_SPOTS, RUNWAYS, STAND_Z, STATIONS, route } from "./layout";

/** Fixed number of display slots (stands, hold spots). A flight keeps its slot while it holds the backend resource. */
export class SlotPool {
  slots: number[];
  constructor(n: number) { this.slots = Array(n).fill(-1); }
  resize(n: number) { if (this.slots.length !== n) this.slots = Array.from({ length: n }, (_, i) => this.slots[i] ?? -1); }
  /** Returns true when membership changed. */
  sync(wanted: number[]): boolean {
    let changed = false;
    this.slots = this.slots.map((p) => (p >= 0 && !wanted.includes(p) ? (changed = true, -1) : p));
    for (const pid of wanted) {
      if (this.slots.includes(pid)) continue;
      const i = this.slots.indexOf(-1);
      if (i >= 0) { this.slots[i] = pid; changed = true; }
    }
    return changed;
  }
  indexOf(pid: number) { return this.slots.indexOf(pid); }
}

type ExitKind = "takeoff" | "hangar" | "flyaway" | "kill" | "fade";
export class Actor {
  pos = new THREE.Vector3();
  yaw = 0; pitch = 0; bank = 0; scale = 1; flash = 0;
  route: THREE.Vector3[] = []; routeKey = "";
  exit: { kind: ExitKind; t: number; runway: number } | null = null;
  lastRunway = 0; rolling = false; lastState = "";
  orbitPhase: number;
  constructor(public flight: Flight, pos: THREE.Vector3, yaw: number) {
    this.pos.copy(pos); this.yaw = yaw; this.orbitPhase = flight.pid * 1.9;
  }
}

const angleDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const standPos = (g: number) => new THREE.Vector3(GATE_X[g], 0, STAND_Z);
const STAND_YAW = Math.atan2(-1, 0);          // nose toward the terminal (+Z)
const TAXI_SPEED = 44;

export class ActorSystem {
  actors = new Map<number, Actor>();
  gates = new SlotPool(4); holds = new SlotPool(6); depQ = new SlotPool(6);
  clockT = 0;
  private gen = -1;
  private listeners = new Set<() => void>();
  pids: number[] = [];                                   // for React: which aircraft to render
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  getPids = () => this.pids;
  private publish() { this.pids = [...this.actors.keys()]; this.listeners.forEach((f) => f()); }

  /** Called when a new backend snapshot arrives: create, update and retire aircraft. */
  sync(snap: Snapshot) {
    let changed = false;
    if (snap.generation !== this.gen) {
      this.gen = snap.generation; this.actors.clear();
      this.gates = new SlotPool(4); this.holds = new SlotPool(6); this.depQ = new SlotPool(6);
      changed = true;
    }
    this.gates.resize(Math.min(4, Math.max(snap.resources.total[0], 1)));
    const live = new Set<number>();
    for (const f of snap.flights) {
      live.add(f.pid);
      let a = this.actors.get(f.pid);
      if (!a) {
        const dep = f.type === "DEP";
        const door = STATIONS.hangarDoor[f.pid % 2];
        const spawn = dep ? door.clone() : new THREE.Vector3(-75 + (f.pid % 4) * 40, 26, -70);
        a = new Actor(f, spawn, dep ? Math.atan2(-1, 0) : 0);
        if (dep) a.scale = 0.01;
        this.actors.set(f.pid, a); changed = true;
      }
      a.flight = f;
      if (f.runway >= 0) a.lastRunway = f.runway;
      if (f.state !== "RUNNING") a.rolling = false;
    }
    for (const [pid, a] of this.actors) {
      if (live.has(pid) || a.exit) continue;
      const fin = finalOf.get(pid);
      const rw = RUNWAYS[a.lastRunway];
      let kind: ExitKind = fin === "flight_killed" ? "kill" : fin === "flight_diverted" ? "flyaway"
        : a.flight.type === "DEP" ? "takeoff" : "hangar";
      if (kind === "takeoff" && Math.abs(a.pos.z - rw.z) > 8) kind = "fade";   // never reached the runway
      a.exit = { kind, t: 0, runway: a.lastRunway }; a.route = []; a.routeKey = "";
    }
    const fl = snap.flights;
    this.gates.sync(fl.filter((f) => f.held[0] > 0).map((f) => f.pid));
    this.holds.sync(fl.filter((f) => f.state === "WAITING" && f.held[0] === 0).map((f) => f.pid));
    this.depQ.sync(fl.filter((f) => f.type === "DEP" && (f.state === "READY" || f.state === "CLEARED")).map((f) => f.pid));
    if (changed) this.publish();
  }

  /** Moves along a ground route; returns true once the goal is reached. */
  private follow(a: Actor, goal: THREE.Vector3, dt: number, speed: number): boolean {
    const key = `${goal.x.toFixed(1)},${goal.z.toFixed(1)}`;
    if (a.routeKey !== key) { a.route = route(a.pos, goal); a.routeKey = key; }
    let left = speed * dt;
    while (left > 0 && a.route.length) {
      const t = a.route[0], d = a.pos.distanceTo(t);
      if (d <= left) { a.pos.copy(t); left -= d; a.route.shift(); }
      else { a.pos.addScaledVector(t.clone().sub(a.pos), left / d); left = 0; }
    }
    return a.route.length === 0;
  }
  private smooth(a: Actor, target: THREE.Vector3, dt: number, k: number) { a.pos.lerp(target, 1 - Math.exp(-k * dt)); }

  update(dt: number, ts: number) {
    const sdt = dt * ts;
    if (sdt <= 0) return;                                  // paused: everything freezes, nothing jumps
    this.clockT += sdt;
    for (const [pid, a] of this.actors) {
      const prev = a.pos.clone(), prevYaw = a.yaw;
      let fixedYaw: number | undefined;
      if (a.exit) fixedYaw = this.stepExit(a, sdt);
      else fixedYaw = this.stepLive(a, sdt);
      if (a.scale < 1 && !a.exit) a.scale = Math.min(1, a.scale + sdt * 1.5);   // fade in at the hangar door

      const vx = (a.pos.x - prev.x) / sdt, vy = (a.pos.y - prev.y) / sdt, vz = (a.pos.z - prev.z) / sdt;
      const hs = Math.hypot(vx, vz);
      let tyaw = a.yaw;
      if (fixedYaw !== undefined) tyaw = fixedYaw; else if (hs > 1.2) tyaw = Math.atan2(-vz, vx);
      a.yaw += angleDiff(tyaw, a.yaw) * (1 - Math.exp(-7 * sdt));
      const tpitch = hs > 2 ? clamp(Math.atan2(vy, hs), -0.3, 0.35) : 0;
      a.pitch += (tpitch - a.pitch) * (1 - Math.exp(-5 * sdt));
      const tbank = clamp(-angleDiff(a.yaw, prevYaw) / sdt * 0.5, -0.5, 0.5);
      a.bank += (tbank - a.bank) * (1 - Math.exp(-5 * sdt));
      if (a.exit && a.exit.t > 6) { this.actors.delete(pid); this.publish(); }
    }
  }

  /** Targets for a live flight, chosen purely from the backend's state. */
  private stepLive(a: Actor, dt: number): number | undefined {
    const f = a.flight, arr = f.type === "ARR";
    const rw = RUNWAYS[Math.max(0, f.runway)];
    const faceRunway = rw.dir > 0 ? 0 : Math.PI;
    a.lastState = f.state;
    if (arr && f.state === "READY") {                      // holding pattern behind the terminal, clear of the runways
      const ang = a.orbitPhase + this.clockT * 0.3, r = 46 + (f.pid % 3) * 8;
      this.smooth(a, new THREE.Vector3(Math.cos(ang) * r, 19 + (f.pid % 3) * 3, Math.sin(ang) * r * 0.5 + 24), dt, 2.2);
      return undefined;
    }
    if (arr && f.state === "CLEARED") {                    // final approach
      const p = clamp(1 - f.remaining / 2, 0, 1), t = 0.4 + 0.6 * p;
      const a0 = new THREE.Vector3(rw.touchX - rw.dir * 75, 20, rw.z), a1 = new THREE.Vector3(rw.touchX, 0.2, rw.z);
      this.smooth(a, a0.lerp(a1, t), dt, 3);
      return faceRunway;
    }
    if (arr && f.state === "RUNNING") {                    // landing roll along the runway
      const p = clamp(1 - f.remaining / 3, 0, 1), frac = 0.12 + p * 1.15;
      this.smooth(a, new THREE.Vector3(rw.touchX + (rw.endX - rw.touchX) * frac, 0, rw.z), dt, 4);
      return faceRunway;
    }
    if (!arr && (f.state === "RUNNING" || f.state === "CLEARED")) {   // take-off roll
      const start = new THREE.Vector3(rw.startX, 0, rw.z);
      if (!a.rolling) {                                    // first taxi to the runway end at speed
        if (this.follow(a, start, dt, 90) || a.pos.distanceTo(start) < 4) a.rolling = true;
        return undefined;
      }
      const p = clamp(1 - f.remaining / 2, 0, 1);
      const x = rw.startX + (rw.endX - rw.startX) * (0.05 + p * 0.75);
      this.smooth(a, new THREE.Vector3(x, p >= 0.5 ? 3 : 0, rw.z), dt, 3);
      return faceRunway;
    }
    // ---- on the ground -------------------------------------------------------
    let goal: THREE.Vector3;
    const g = this.gates.indexOf(f.pid);
    if (f.state === "SERVICE" || (f.state === "WAITING" && g >= 0)) goal = standPos(Math.max(g, 0));
    else if (f.state === "WAITING") goal = HOLD_SPOTS[Math.max(0, this.holds.indexOf(f.pid))];
    else goal = DEP_QUEUE[Math.max(0, this.depQ.indexOf(f.pid))];
    const arrived = this.follow(a, goal, dt, TAXI_SPEED);
    if (!arrived) return undefined;
    return f.state === "READY" ? 0 : STAND_YAW;            // queue nose to tail for take-off, otherwise face the terminal
  }

  private stepExit(a: Actor, dt: number): number | undefined {
    const e = a.exit!; e.t += dt;
    const rw = RUNWAYS[e.runway];
    switch (e.kind) {
      case "takeoff": {
        const v = 38 + e.t * 28;
        a.pos.x += rw.dir * v * dt; a.pos.y += (4 + e.t * 7) * dt;
        a.pos.z += (rw.z - a.pos.z) * Math.min(1, 4 * dt);
        return rw.dir > 0 ? 0 : Math.PI;
      }
      case "hangar": {
        const arrived = this.follow(a, STATIONS.hangarDoor[a.flight.pid % 2], dt, TAXI_SPEED);
        if (arrived) { a.scale = Math.max(0, a.scale - dt / 0.8); if (a.scale <= 0) e.t = 99; }
        return undefined;
      }
      case "flyaway": {
        const d = new THREE.Vector3(a.pos.x, 0, a.pos.z + 10);
        if (d.lengthSq() < 1) d.set(1, 0, 0);
        d.normalize();
        a.pos.addScaledVector(d, 34 * dt); a.pos.y += 5 * dt;
        return undefined;
      }
      case "kill": a.flash = 1; a.scale = Math.max(0, 1 - e.t / 1.2); if (e.t > 1.2) e.t = 99; return undefined;
      default: a.scale = Math.max(0, 1 - e.t / 0.6); if (e.t > 0.6) e.t = 99; return undefined;
    }
  }
}

