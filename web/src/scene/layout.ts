import * as THREE from "three";

// World: X east, Z south (toward the viewer), Y up. One unit is roughly one metre of a miniature airport.
export const GATE_X = [-18, -6, 6, 18];                 // four stands, nose-in toward the terminal
export const STAND_Z = 2;
export const HOLD_SPOTS = [-30, -18, -6, 6, 18, 30].map((x) => new THREE.Vector3(x, 0, -12));
export const DEP_QUEUE = [0, 12, -12, 24, -24, 34].map((x) => new THREE.Vector3(x, 0, -18));

// Backend runway 0 is the near one (lands eastbound), runway 1 the far one (lands westbound).
export interface RunwayGeo { z: number; dir: 1 | -1; touchX: number; startX: number; endX: number }
export const RUNWAYS: RunwayGeo[] = [
  { z: -30, dir: 1,  touchX: -48, startX: -46, endX: 46 },
  { z: -42, dir: -1, touchX: 48,  startX: 46,  endX: -46 },
];

export const STATIONS = {
  fuel: new THREE.Vector3(-48, 0, 0),
  fuelPark: [new THREE.Vector3(-44, 0, -2), new THREE.Vector3(-44, 0, 3)],
  crewHome: [new THREE.Vector3(44, 0, -2), new THREE.Vector3(46, 0, 0), new THREE.Vector3(44, 0, 2)],
  depot: new THREE.Vector3(46, 0, 8),
  depotPick: new THREE.Vector3(43, 0, 8),
  hangarDoor: [new THREE.Vector3(-40, 0, 8), new THREE.Vector3(40, 0, 8)],
};

// ---- ground graph: planes, trucks and workers share it -----------------------
const N: Record<string, [number, number]> = {
  TNw58: [-58, -18], TNw46: [-46, -18], TNw34: [-34, -18], TN0: [0, -18], TNe34: [34, -18], TNe46: [46, -18], TNe58: [58, -18],
  "Q-24": [-24, -18], "Q-12": [-12, -18], Q12: [12, -18], Q24: [24, -18],
  PWn: [-58, -42], PEn: [58, -42],
  RNw: [-46, -30], RNe: [46, -30], RFe: [46, -42], RFw: [-46, -42],
  LW: [-34, -6], LE: [34, -6],
  HDw: [-40, 8], HDe: [40, 8], FS: [-44, -6], CS: [44, -6],
};
for (const x of GATE_X) { N[`L${x}`] = [x, -6]; N[`S${x}`] = [x, STAND_Z]; }
for (const h of HOLD_SPOTS) { N[`L${h.x}`] = [h.x, -6]; N[`H${h.x}`] = [h.x, -12]; }

const E: [string, string][] = [
  ["TNw58", "TNw46"], ["TNw46", "TNw34"], ["TNw34", "Q-24"], ["Q-24", "Q-12"], ["Q-12", "TN0"], ["TN0", "Q12"], ["Q12", "Q24"], ["Q24", "TNe34"], ["TNe34", "TNe46"], ["TNe46", "TNe58"],
  ["TNw58", "PWn"], ["TNe58", "PEn"], ["PWn", "RFw"], ["PEn", "RFe"],
  ["RNw", "TNw46"], ["RNe", "TNe46"],
  ["TNw34", "LW"], ["TNe34", "LE"], ["LW", "FS"], ["LE", "CS"], ["LW", "HDw"], ["LE", "HDe"],
  ["LW", "L-30"], ["L-30", "L-18"], ["L-18", "L-6"], ["L-6", "L6"], ["L6", "L18"], ["L18", "L30"], ["L30", "LE"],
];
for (const x of GATE_X) E.push([`L${x}`, `S${x}`]);
for (const h of HOLD_SPOTS) E.push([`L${h.x}`, `H${h.x}`]);

/** Every graph edge as [x1, z1, x2, z2]: the environment draws these as taxiways. */
export const SEGMENTS: [number, number, number, number][] = E.map(([a, b]) => [N[a][0], N[a][1], N[b][0], N[b][1]]);

const names = Object.keys(N);
const pts = names.map((n) => new THREE.Vector3(N[n][0], 0, N[n][1]));
const adj: { to: number; w: number }[][] = names.map(() => []);
for (const [a, b] of E) {
  const i = names.indexOf(a), j = names.indexOf(b);
  if (i < 0 || j < 0) throw new Error(`bad edge ${a}-${b}`);
  const w = pts[i].distanceTo(pts[j]);
  adj[i].push({ to: j, w }); adj[j].push({ to: i, w });
}
const nearest = (p: THREE.Vector3) => {
  let best = 0, bd = Infinity;
  pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } });
  return best;
};

/** Shortest ground route from one point to another, as a list of waypoints (Dijkstra on the tiny graph above). */
export function route(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
  const s = nearest(from), t = nearest(to);
  const dist = names.map(() => Infinity), prev = names.map(() => -1), done = names.map(() => false);
  dist[s] = 0;
  for (let k = 0; k < names.length; k++) {
    let u = -1;
    for (let i = 0; i < names.length; i++) if (!done[i] && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || dist[u] === Infinity) break;
    done[u] = true;
    for (const { to: v, w } of adj[u]) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  const path: THREE.Vector3[] = [];
  for (let c = t; c >= 0; c = prev[c]) path.unshift(pts[c].clone());
  path.push(to.clone());
  return path;
}
export const nodePos = (name: string) => new THREE.Vector3(N[name][0], 0, N[name][1]);
