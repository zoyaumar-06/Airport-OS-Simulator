import type { RefObject } from "react";
import * as THREE from "three";

const geo = new THREE.BoxGeometry(0.5, 0.42, 0.5);

/** A carried crate. Its colour tells its stage: brown at the depot, amber while carried, green once delivered. */
export function CargoBox({ meshRef, matRef }: { meshRef: RefObject<THREE.Mesh>; matRef: RefObject<THREE.MeshStandardMaterial> }) {
  return (
    <mesh ref={meshRef} geometry={geo} position={[0.55, 0.95, 0]} visible={false} castShadow>
      <meshStandardMaterial ref={matRef} color="#f59e0b" />
    </mesh>
  );
}
