import { useFrame } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Quality } from "../../store/simulationStore";
import { Buildings } from "./Buildings";
import { Runway } from "./Runway";
import { Terminal } from "./Terminal";
import { Apron, Taxiways } from "./Taxiway";

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Trees as two instanced meshes (trunks and crowns): hundreds of trees, two draw calls. */
const Trees = memo(function Trees({ count }: { count: number }) {
  const crowns = useRef<THREE.InstancedMesh>(null!), trunks = useRef<THREE.InstancedMesh>(null!);
  const pts = useMemo(() => {
    const r = rng(7), out: [number, number, number][] = [];
    while (out.length < count) {
      const x = (r() - 0.5) * 230, z = -75 + r() * 160;
      if (x > -68 && x < 68 && z > -52 && z < 34) continue;           // keep the airfield clear
      out.push([x, z, 0.8 + r() * 0.8]);
    }
    return out;
  }, [count]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), s = new THREE.Matrix4();
    pts.forEach(([x, z, k], i) => {
      crowns.current.setMatrixAt(i, m.makeTranslation(x, 3.6 * k, z).multiply(s.makeScale(k, k, k)));
      trunks.current.setMatrixAt(i, m.makeTranslation(x, 0.9 * k, z).multiply(s.makeScale(k, k, k)));
    });
    crowns.current.instanceMatrix.needsUpdate = trunks.current.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return (
    <group>
      <instancedMesh ref={crowns} args={[undefined, undefined, count]} frustumCulled={false}><coneGeometry args={[1.8, 4.6, 7]} /><meshStandardMaterial color="#4caf5c" /></instancedMesh>
      <instancedMesh ref={trunks} args={[undefined, undefined, count]} frustumCulled={false}><cylinderGeometry args={[0.3, 0.4, 1.8, 6]} /><meshStandardMaterial color="#7a5638" /></instancedMesh>
    </group>
  );
});

const Clouds = memo(function Clouds() {
  const g = useRef<THREE.Group>(null!);
  useFrame((_, dt) => { g.current.position.x = ((g.current.position.x + dt * 1.2 + 140) % 280) - 140; });
  return (
    <group ref={g}>
      {[[-95, 34, 120], [-30, 42, 150], [40, 36, 125], [100, 44, 145], [0, 50, 175]].map(([x, y, z], i) => (
        <group key={i} position={[x, y, z]}>
          {[[0, 0, 0, 7], [6, -1, 1, 5], [-6, -1, -1, 5.5]].map(([a, b, c, r], j) => (
            <mesh key={j} position={[a, b, c]} scale={[1.5, 0.6, 1]}><sphereGeometry args={[r, 12, 8]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.9} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
});

export const AirportEnvironment = memo(function AirportEnvironment({ quality }: { quality: Quality }) {
  const shadow = quality === "high" ? 2048 : 1024;
  return (
    <group>
      <color attach="background" args={["#bfe1ff"]} />
      <fog attach="fog" args={["#cfe8ff", 170, 360]} />
      <hemisphereLight args={["#f2f8ff", "#a9c78f", 1.35]} />
      <directionalLight position={[-55, 95, -60]} intensity={2.1} castShadow={quality !== "low"}
        shadow-mapSize={[shadow, shadow]} shadow-camera-left={-85} shadow-camera-right={85}
        shadow-camera-top={70} shadow-camera-bottom={-70} shadow-camera-near={10} shadow-camera-far={260} shadow-bias={-0.0004} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, -8]} receiveShadow><planeGeometry args={[420, 320]} /><meshStandardMaterial color="#8fcf74" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, -8]} receiveShadow><planeGeometry args={[140, 90]} /><meshStandardMaterial color="#a3dc88" /></mesh>
      <Taxiways /><Apron />
      <Runway index={0} /><Runway index={1} />
      <Terminal /><Buildings />
      <Trees count={quality === "low" ? 25 : quality === "medium" ? 80 : 160} />
      {quality !== "low" && <Clouds />}
    </group>
  );
});
