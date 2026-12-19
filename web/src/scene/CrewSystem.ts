import * as THREE from "three";
import type { Snapshot } from "../types/simulation";
import type { ActorSystem } from "./ActorSystem";
import { SlotPool } from "./ActorSystem";
import { STATIONS, route } from "./layout";

export interface WorkerHandle {
  root: THREE.Group; legL: THREE.Group; legR: THREE.Group; armL: THREE.Group; armR: THREE.Group;
  box: THREE.Mesh; boxMat: THREE.MeshStandardMaterial;
}
export interface TruckHandle { root: THREE.Group; hose: THREE.Mesh; tank: THREE.Mesh }

type WMode = "idle" | "toDepot" | "pick" | "toPlane" | "load" | "home";
class Worker {
  pos = new THREE.Vector3(); yaw = Math.PI / 2; mode: WMode = "idle"; t = 0; phase = 0;
  carrying = false; moving = false; h: WorkerHandle | null = null;
  constructor(public home: THREE.Vector3) { this.pos.copy(home); }
}
type TMode = "parked" | "drive" | "refuel" | "back";
class Truck {
  pos = new THREE.Vector3(); yaw = 0; mode: TMode = "parked"; route: THREE.Vector3[] = []; routeKey = "";
  h: TruckHandle | null = null;
  constructor(public park: THREE.Vector3) { this.pos.copy(park); this.yaw = Math.PI; }
}

const WORKER_SPEED = 16, TRUCK_SPEED = 32, LANE_Z = -6, WALK_Z = -3;
const onStand = (p: THREE.Vector3) => p.z > LANE_Z + 0.5 && Math.abs(p.x) < 32;
/** Truck route that enters and leaves a stand from the taxi lane, beside the plane rather than through it. */
function truckRoute(from: THREE.Vector3, to: THREE.Vector3) {
  const out: THREE.Vector3[] = [], start = from.clone(), end = to.clone();
  if (onStand(from)) { start.z = LANE_Z; out.push(start.clone()); }
  if (onStand(to)) end.z = LANE_Z;
  if (Math.abs(start.z - LANE_Z) < 0.1 && Math.abs(end.z - LANE_Z) < 0.1) out.push(end); else out.push(...route(start, end));
  if (onStand(to)) out.push(to.clone());
  return out;
}
const faceTo = (from: THREE.Vector3, to: THREE.Vector3) => Math.atan2(-(to.z - from.z), to.x - from.x);
const turn = (cur: number, target: number, k: number) => {
  let d = target - cur; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  return cur + d * k;
};

/** Drives workers and fuel trucks. A worker or truck works only while the backend says the flight HOLDS a crew / truck. */
export class CrewSystem {
  crewPool = new SlotPool(3); truckPool = new SlotPool(2);
  workers: Worker[] = STATIONS.crewHome.map((h) => new Worker(h.clone()));
  trucks: Truck[] = STATIONS.fuelPark.map((p) => new Truck(p.clone()));
  crewTotal = 3; truckTotal = 2;
  private gen = -1;
  private listeners = new Set<() => void>();
  subscribe = (f: () => void) => { this.listeners.add(f); return () => { this.listeners.delete(f); }; };
  version = 0;

  sync(snap: Snapshot) {
    if (snap.generation !== this.gen) {
      this.gen = snap.generation;
      this.workers.forEach((w) => { w.pos.copy(w.home); w.mode = "idle"; w.carrying = false; });
      this.trucks.forEach((t) => { t.pos.copy(t.park); t.mode = "parked"; t.route = []; t.routeKey = ""; });
    }
    const [, crews, trucks] = snap.resources.total;
    if (crews !== this.crewTotal || trucks !== this.truckTotal) {
      this.crewTotal = crews; this.truckTotal = trucks;
      this.crewPool.resize(Math.min(crews, this.workers.length)); this.truckPool.resize(Math.min(trucks, this.trucks.length));
      this.version++; this.listeners.forEach((f) => f());
    }
    this.crewPool.sync(snap.flights.filter((f) => f.held[1] > 0).map((f) => f.pid));
    this.truckPool.sync(snap.flights.filter((f) => f.held[2] > 0).map((f) => f.pid));
  }

  /** Next point to walk toward: along the service path behind the planes, never through them. */
  private waypoint(p: THREE.Vector3, goal: THREE.Vector3): THREE.Vector3 {
    const side = (v: number) => (Math.abs(v) > 33.5 ? Math.sign(v) : 0), EDGE = 33;      // 0 = on the apron
    if (Math.abs(p.x - goal.x) <= 1 || (side(goal.x) && side(p.x) === side(goal.x))) return goal;
    if (side(goal.x) && p.x * side(goal.x) > EDGE - 0.5) return goal;                    // at the edge: go to the depot
    if (side(p.x)) return new THREE.Vector3(side(p.x) * EDGE, 0, WALK_Z);
    if (Math.abs(p.z - WALK_Z) > 0.4) return new THREE.Vector3(p.x, 0, WALK_Z);
    return new THREE.Vector3(side(goal.x) ? side(goal.x) * EDGE : goal.x, 0, WALK_Z);
  }
  private walk(w: Worker, finalGoal: THREE.Vector3, dt: number): boolean {
    const goal = this.waypoint(w.pos, finalGoal);
    const d = w.pos.distanceTo(goal);
    if (goal === finalGoal && d < 0.35) { w.moving = false; return true; }
    const step = Math.min(d, WORKER_SPEED * dt);
    w.yaw = turn(w.yaw, faceTo(w.pos, goal), Math.min(1, 10 * dt));
    if (d > 1e-4) w.pos.addScaledVector(goal.clone().sub(w.pos).normalize(), step);
    w.moving = true;
    return false;
  }

  update(dt: number, ts: number, actors: ActorSystem) {
    const sdt = dt * ts;                              // 0 while paused: nobody moves, but poses are still applied
    this.workers.forEach((w, i) => this.stepWorker(w, i, sdt, actors));
    this.trucks.forEach((t, i) => this.stepTruck(t, i, sdt, actors));
  }

  private stepWorker(w: Worker, i: number, dt: number, actors: ActorSystem) {
    const pid = i < this.crewPool.slots.length ? this.crewPool.slots[i] : -1;
    const plane = pid >= 0 ? actors.actors.get(pid) : undefined;
    w.moving = false; w.t += dt;
    if (!plane) {                                     // not assigned: put the box down and walk home
      w.carrying = false;
      if (this.walk(w, w.home, dt)) { w.mode = "idle"; w.yaw = turn(w.yaw, Math.PI / 2, Math.min(1, 6 * dt)); }
      else w.mode = "home";
    } else {
      if (w.mode === "idle" || w.mode === "home") { w.mode = "toDepot"; w.t = 0; }
      const side = plane.pos.clone().add(new THREE.Vector3(-4.8, 0, 2.5)); side.y = 0;
      if (w.mode === "toDepot" && this.walk(w, STATIONS.depotPick, dt)) { w.mode = "pick"; w.t = 0; }
      else if (w.mode === "pick" && w.t > 0.7) { w.mode = "toPlane"; w.carrying = true; w.t = 0; w.h && (w.h.boxMat.color.set("#f59e0b")); }
      else if (w.mode === "toPlane" && this.walk(w, side, dt)) { w.mode = "load"; w.t = 0; }
      else if (w.mode === "load" && w.t > 0.9) { w.carrying = false; w.mode = "toDepot"; w.t = 0; }
      if (w.mode === "pick") { w.carrying = w.t > 0.35; w.yaw = turn(w.yaw, faceTo(w.pos, STATIONS.depot), Math.min(1, 8 * dt)); }
      if (w.mode === "load") w.yaw = turn(w.yaw, faceTo(w.pos, plane.pos), Math.min(1, 8 * dt));
    }
    w.phase += dt * (w.moving ? 11 : 0);
    const h = w.h; if (!h) return;
    h.root.position.copy(w.pos); h.root.rotation.y = w.yaw;
    const swing = w.moving ? Math.sin(w.phase) : 0;
    h.legL.rotation.z = swing * 0.7; h.legR.rotation.z = -swing * 0.7;
    if (w.mode === "load") {                          // lift the box up toward the hold
      const u = Math.min(1, w.t / 0.9);
      h.armL.rotation.z = h.armR.rotation.z = 1.2 + u * 0.9;
      h.box.position.set(0.55 + u * 0.1, 0.95 + u * 0.55, 0);
      h.boxMat.color.set(u > 0.6 ? "#34d399" : "#f59e0b");            // delivered
      h.box.visible = u < 0.95; h.box.scale.setScalar(1 - u * 0.5);
    } else if (w.carrying) {
      h.armL.rotation.z = h.armR.rotation.z = 1.25 + swing * 0.08;
      h.box.position.set(0.55, 0.95, 0); h.box.visible = true; h.box.scale.setScalar(1); h.boxMat.color.set("#f59e0b");
    } else if (w.mode === "pick") {
      h.armL.rotation.z = h.armR.rotation.z = 0.6; h.box.visible = false;
    } else {
      h.armL.rotation.z = -swing * 0.6; h.armR.rotation.z = swing * 0.6; h.box.visible = false;
    }
  }

  private stepTruck(t: Truck, i: number, dt: number, actors: ActorSystem) {
    const pid = i < this.truckPool.slots.length ? this.truckPool.slots[i] : -1;
    const plane = pid >= 0 ? actors.actors.get(pid) : undefined;
    const goal = plane ? plane.pos.clone().add(new THREE.Vector3(5.6, 0, 1)) : t.park;
    goal.y = 0;
    if (plane && t.mode !== "refuel") t.mode = "drive"; else if (!plane && t.mode !== "parked") t.mode = "back";
    const key = `${goal.x.toFixed(0)},${goal.z.toFixed(0)}`;
    if (t.mode === "drive" || t.mode === "back") {
      if (t.routeKey !== key) { t.route = truckRoute(t.pos, goal); t.routeKey = key; }
      let left = TRUCK_SPEED * dt;
      const before = t.pos.clone();
      while (left > 0 && t.route.length) {
        const p = t.route[0], d = t.pos.distanceTo(p);
        if (d <= left) { t.pos.copy(p); left -= d; t.route.shift(); } else { t.pos.addScaledVector(p.clone().sub(t.pos), left / d); left = 0; }
      }
      if (t.pos.distanceTo(before) > 0.001) t.yaw = turn(t.yaw, faceTo(before, t.pos), Math.min(1, 9 * dt));
      if (!t.route.length) {
        if (t.mode === "drive") t.mode = "refuel"; else { t.mode = "parked"; t.yaw = turn(t.yaw, Math.PI, 0.5); }
      }
    } else if (t.mode === "refuel") {
      if (!plane) t.mode = "back";
      else if (t.pos.distanceTo(goal) > 1.5) t.mode = "drive";          // the plane moved: follow it
      else t.yaw = turn(t.yaw, faceTo(t.pos, plane.pos), Math.min(1, 6 * dt));
    }
    const h = t.h; if (!h) return;
    h.root.position.copy(t.pos); h.root.rotation.y = t.yaw;
    const refuel = t.mode === "refuel" && !!plane;
    h.hose.visible = refuel;
    if (refuel && plane) {                              // hose from the truck to the aircraft
      const a = t.pos.clone().add(new THREE.Vector3(Math.cos(t.yaw) * 0.8, 1.1, -Math.sin(t.yaw) * 0.8));
      const b = plane.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
      const dir = b.clone().sub(a), len = dir.length();
      h.hose.position.copy(a).addScaledVector(dir, 0.5);
      h.hose.scale.set(1, len, 1);
      h.hose.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      (h.tank.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.25 + 0.2 * Math.sin(performance.now() / 160);
    } else (h.tank.material as THREE.MeshStandardMaterial).emissiveIntensity = 0;
  }
}
