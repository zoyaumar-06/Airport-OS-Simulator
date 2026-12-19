import { memo } from "react";
import { SEGMENTS } from "../../scene/layout";

/** Draws every ground-graph edge as a taxiway, so planes visibly drive on real roads. */
export const Taxiways = memo(function Taxiways() {
  return (
    <group>
      {SEGMENTS.map(([x1, z1, x2, z2], i) => {
        const len = Math.hypot(x2 - x1, z2 - z1) + 3.6, ang = Math.atan2(-(z2 - z1), x2 - x1);
        const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
        return (
          <group key={i} position={[cx, 0, cz]} rotation={[0, ang, 0]}>
            <mesh receiveShadow position={[0, 0.04, 0]}><boxGeometry args={[len, 0.08, 3.6]} /><meshStandardMaterial color="#4a505d" /></mesh>
            <mesh position={[0, 0.09, 0]}><boxGeometry args={[len - 3.6, 0.01, 0.14]} /><meshStandardMaterial color="#f2c230" /></mesh>
          </group>
        );
      })}
    </group>
  );
});

/** Concrete apron in front of the terminal, with painted stand boxes. */
export const Apron = memo(function Apron() {
  return (
    <group>
      <mesh receiveShadow position={[0, 0.03, -2]}><boxGeometry args={[84, 0.06, 24]} /><meshStandardMaterial color="#b9bec8" /></mesh>
      {[-18, -6, 6, 18].map((x) => (
        <group key={x} position={[x, 0.08, 2.5]}>
          <mesh position={[0, 0, 0]}><boxGeometry args={[9, 0.01, 0.16]} /><meshStandardMaterial color="#f2c230" /></mesh>
          <mesh position={[-4.5, 0, 2.5]}><boxGeometry args={[0.16, 0.01, 5]} /><meshStandardMaterial color="#f2c230" /></mesh>
          <mesh position={[4.5, 0, 2.5]}><boxGeometry args={[0.16, 0.01, 5]} /><meshStandardMaterial color="#f2c230" /></mesh>
        </group>
      ))}
    </group>
  );
});
