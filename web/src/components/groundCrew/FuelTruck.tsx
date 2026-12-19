import { memo, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { TruckHandle } from "../../scene/CrewSystem";

const geo = {
  chassis: new THREE.BoxGeometry(3.6, 0.5, 1.7), cab: new THREE.BoxGeometry(1.1, 1.1, 1.6),
  tank: new THREE.CylinderGeometry(0.78, 0.78, 2.5, 18), stripe: new THREE.CylinderGeometry(0.8, 0.8, 0.5, 18),
  wheel: new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14), hose: new THREE.CylinderGeometry(0.07, 0.07, 1, 6),
  glass: new THREE.BoxGeometry(0.1, 0.5, 1.3),
};

/** Fuel truck (faces +X). The hose and tank glow are driven by CrewSystem while it refuels. */
export const FuelTruck = memo(function FuelTruck({ onReady }: { onReady: (h: TruckHandle) => void }) {
  const root = useRef<THREE.Group>(null!), hose = useRef<THREE.Mesh>(null!), tank = useRef<THREE.Mesh>(null!);
  useLayoutEffect(() => { onReady({ root: root.current, hose: hose.current, tank: tank.current }); }, [onReady]);
  return (
    <>
      <group ref={root}>
        <mesh castShadow geometry={geo.chassis} position={[0, 0.65, 0]}><meshStandardMaterial color="#334155" /></mesh>
        <mesh castShadow geometry={geo.cab} position={[1.25, 1.35, 0]}><meshStandardMaterial color="#ef4444" /></mesh>
        <mesh geometry={geo.glass} position={[1.82, 1.5, 0]}><meshStandardMaterial color="#9ad0f5" /></mesh>
        <mesh ref={tank} castShadow geometry={geo.tank} position={[-0.5, 1.5, 0]} rotation={[0, 0, Math.PI / 2]}>
          <meshStandardMaterial color="#f8fafc" emissive="#fbbf24" emissiveIntensity={0} />
        </mesh>
        <mesh geometry={geo.stripe} position={[-0.5, 1.5, 0]} rotation={[0, 0, Math.PI / 2]}><meshStandardMaterial color="#ef4444" /></mesh>
        {[[1.2, 0.8], [1.2, -0.8], [-1.1, 0.8], [-1.1, -0.8]].map(([x, z], i) => (
          <mesh key={i} geometry={geo.wheel} position={[x, 0.4, z]} rotation={[Math.PI / 2, 0, 0]}><meshStandardMaterial color="#111827" /></mesh>
        ))}
      </group>
      <mesh ref={hose} geometry={geo.hose} visible={false}><meshStandardMaterial color="#f97316" /></mesh>
    </>
  );
});
