import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

/** Many copies of one box in a single draw call (runway lights, dashes, crates). */
export function Boxes({ items, size, color, emissive = "#000000", emissiveIntensity = 0, receiveShadow = false }: {
  items: [number, number, number][]; size: [number, number, number]; color: string;
  emissive?: string; emissiveIntensity?: number; receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    items.forEach((p, i) => ref.current.setMatrixAt(i, m.makeTranslation(p[0], p[1], p[2])));
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} receiveShadow={receiveShadow} frustumCulled={false}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} emissive={emissive} emissiveIntensity={emissiveIntensity} />
    </instancedMesh>
  );
}
