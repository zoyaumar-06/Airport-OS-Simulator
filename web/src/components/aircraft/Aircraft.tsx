import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useRef } from "react";
import * as THREE from "three";
import { world } from "../../scene/world";
import { selectFlight, store } from "../../store/simulationStore";
import { Label } from "../../scene/Label";
import type { Flight } from "../../types/simulation";
import { CLASS_COLOR, STATE_COLOR } from "../../utils/eventFormatters";

/** A flat swept surface: root chord (x r0..r1) tapering to the tip chord (x t0..t1) at the given span. */
function blade(side: number, r0: number, r1: number, t0: number, t1: number, span: number) {
  const sh = new THREE.Shape([[r0, 0], [t0, side * span], [t1, side * span], [r1, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }).rotateX(Math.PI / 2);
}
// Shared geometry: every aircraft reuses the same buffers.
const G = {
  fuselage: new THREE.CapsuleGeometry(0.85, 5.6, 4, 14),
  wings: [1, -1].map((s) => blade(s, 1.2, -1.2, -1.5, -2.5, 5.2)),
  stabs: [1, -1].map((s) => blade(s, 0.6, -0.6, -0.5, -1.1, 2.1)),
  fin: new THREE.BoxGeometry(1.7, 2.1, 0.16),
  engine: new THREE.CylinderGeometry(0.45, 0.4, 1.5, 12),
  window: new THREE.BoxGeometry(3.4, 0.22, 1.74),
  cockpit: new THREE.BoxGeometry(0.7, 0.3, 1.3),
  ring: new THREE.RingGeometry(5.2, 5.9, 40),
  beacon: new THREE.SphereGeometry(0.22, 8, 8),
  strut: new THREE.BoxGeometry(0.14, 0.9, 0.14), tyre: new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12),
};
const M = {
  body: new THREE.MeshStandardMaterial({ color: "#f5f7fb", roughness: 0.55 }),
  cargo: new THREE.MeshStandardMaterial({ color: "#f3e3c3", roughness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: "#26303f" }),
  engine: new THREE.MeshStandardMaterial({ color: "#9aa6b8", metalness: 0.4, roughness: 0.4 }),
};
const BODY_Y = 1.55;                                        // fuselage height, so the wheels touch the ground
const GEAR: [number, number][] = [[2.3, 0], [-0.7, 0.9], [-0.7, -0.9]];
const finMat = (cls: string) => new THREE.MeshStandardMaterial({ color: CLASS_COLOR[cls] });
const FIN = { EMERGENCY: finMat("EMERGENCY"), SCHEDULED: finMat("SCHEDULED"), CARGO: finMat("CARGO") } as Record<string, THREE.MeshStandardMaterial>;

export const Aircraft = memo(function Aircraft({ pid }: { pid: number }) {
  const live = store.useSel((s) => s.flightMap.get(pid));
  const flight: Flight = live ?? world.actors.actors.get(pid)?.flight!;
  const selected = store.useSel((s) => s.selectedPid === pid);
  const inDeadlock = store.useSel((s) => !!s.snap?.deadlocked.includes(pid));
  const group = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const beacon = useRef<THREE.Mesh>(null!);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0.8, side: THREE.DoubleSide }), []);
  const state = live?.state ?? "DONE";

  useFrame(() => {                                          // transform comes from the actor system, never from React state
    const a = world.actors.actors.get(pid); if (!a) return;
    const g = group.current;
    g.position.copy(a.pos); g.rotation.set(a.bank, a.yaw, a.pitch, "YZX"); g.scale.setScalar(Math.max(a.scale, 0.001));
    const hl = store.get().highlight, pulse = hl && hl.pid === pid && performance.now() < hl.until;
    const showRing = selected || pulse || inDeadlock;
    ring.current.visible = showRing;
    if (showRing) {
      const t = performance.now() / 1000;
      ringMat.color.set(inDeadlock ? "#ef4444" : pulse ? "#a78bfa" : "#ffffff");
      ring.current.scale.setScalar(1 + 0.12 * Math.sin(t * 6));
    }
    if (beacon.current) (beacon.current.material as THREE.MeshBasicMaterial).color.set(Math.sin(performance.now() / 120) > 0 ? "#ff2222" : "#550000");
    if (a.flash) g.visible = Math.sin(performance.now() / 60) > -0.4;
  });

  if (!flight) return null;
  const cargo = flight.cls === "CARGO";
  return (
    <group ref={group} onClick={(e) => { e.stopPropagation(); selectFlight(selected ? null : pid); }}>
      <group position={[0, BODY_Y, 0]}>
      <mesh castShadow geometry={G.fuselage} material={cargo ? M.cargo : M.body} rotation={[0, 0, Math.PI / 2]} scale={cargo ? [1, 1, 1.12] : 1} />
      <mesh geometry={G.window} material={M.dark} position={[1.2, 0.18, 0]} />
      <mesh geometry={G.cockpit} material={M.dark} position={[3.05, 0.2, 0]} />
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh castShadow geometry={G.wings[s > 0 ? 0 : 1]} material={M.body} position={[0.4, -0.2, s * 0.6]} />
          <mesh geometry={G.engine} material={M.engine} position={[0.2, -0.75, s * 2.1]} rotation={[0, 0, Math.PI / 2]} />
          <mesh geometry={G.stabs[s > 0 ? 0 : 1]} material={M.body} position={[-3.3, 0.35, s * 0.3]} />
        </group>
      ))}
      <mesh castShadow geometry={G.fin} material={FIN[flight.cls]} position={[-3.8, 1.35, 0]} rotation={[0, 0, 0.35]} />
      <mesh geometry={G.window} material={FIN[flight.cls]} position={[-0.6, -0.15, 0]} scale={[1.5, 0.45, 1.02]} />
      {flight.cls === "EMERGENCY" && <mesh ref={beacon} geometry={G.beacon} position={[-3.9, 2.55, 0]}><meshBasicMaterial color="#ff2222" /></mesh>}
      {GEAR.map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh geometry={G.strut} material={M.engine} position={[0, -0.95, 0]} />
          <mesh geometry={G.tyre} material={M.dark} position={[0, -1.25, 0]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      ))}
      </group>
      <mesh ref={ring} geometry={G.ring} material={ringMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]} visible={false} />
      <Label position={[0, 5.6, 0]} layer={2} className={`flightTag ${selected ? "sel" : ""}`}
        lead={`F${pid}`} leadColor={CLASS_COLOR[flight.cls]} text={state} color={STATE_COLOR[state]} />
    </group>
  );
});
