import { memo, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import type { WorkerHandle } from "../../scene/CrewSystem";
import { CargoBox } from "./CargoBox";

const geo = {
  torso: new THREE.BoxGeometry(0.32, 0.62, 0.55), head: new THREE.SphereGeometry(0.21, 12, 10),
  helmet: new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  limb: new THREE.BoxGeometry(0.17, 0.6, 0.17),
};
const mat = {
  vest: new THREE.MeshStandardMaterial({ color: "#ff7a1a" }), pants: new THREE.MeshStandardMaterial({ color: "#2b3a55" }),
  skin: new THREE.MeshStandardMaterial({ color: "#e0b08a" }), helmet: new THREE.MeshStandardMaterial({ color: "#fde047" }),
};

/** A low-poly humanoid (faces +X). Legs and arms are pivot groups that CrewSystem swings each frame. */
export const GroundWorker = memo(function GroundWorker({ onReady }: { onReady: (h: WorkerHandle) => void }) {
  const root = useRef<THREE.Group>(null!), legL = useRef<THREE.Group>(null!), legR = useRef<THREE.Group>(null!);
  const armL = useRef<THREE.Group>(null!), armR = useRef<THREE.Group>(null!), box = useRef<THREE.Mesh>(null!);
  const boxMat = useRef<THREE.MeshStandardMaterial>(null!);
  useLayoutEffect(() => {
    onReady({ root: root.current, legL: legL.current, legR: legR.current, armL: armL.current, armR: armR.current, box: box.current, boxMat: boxMat.current });
  }, [onReady]);
  return (
    <group ref={root} scale={1.5}>
      <group ref={legL} position={[0, 0.62, 0.14]}><mesh geometry={geo.limb} material={mat.pants} position={[0, -0.3, 0]} /></group>
      <group ref={legR} position={[0, 0.62, -0.14]}><mesh geometry={geo.limb} material={mat.pants} position={[0, -0.3, 0]} /></group>
      <mesh castShadow geometry={geo.torso} material={mat.vest} position={[0, 0.93, 0]} />
      <mesh geometry={geo.head} material={mat.skin} position={[0, 1.4, 0]} />
      <mesh geometry={geo.helmet} material={mat.helmet} position={[0, 1.42, 0]} />
      <group ref={armL} position={[0, 1.2, 0.36]}><mesh geometry={geo.limb} material={mat.vest} position={[0, -0.25, 0]} scale={[1, 0.85, 1]} /></group>
      <group ref={armR} position={[0, 1.2, -0.36]}><mesh geometry={geo.limb} material={mat.vest} position={[0, -0.25, 0]} scale={[1, 0.85, 1]} /></group>
      <CargoBox meshRef={box} matRef={boxMat} />
    </group>
  );
});
