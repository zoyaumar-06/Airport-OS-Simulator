import { Label } from "../../scene/Label";
import { memo, useMemo } from "react";
import { Boxes } from "../../scene/Instanced";
import { store } from "../../store/simulationStore";

const Hangar = memo(function Hangar({ x }: { x: number }) {
  return (
    <group position={[x, 0, 17]}>
      <mesh castShadow receiveShadow position={[0, 2.6, 0]}><boxGeometry args={[14, 5.2, 12]} /><meshStandardMaterial color="#9aa6b8" /></mesh>
      <mesh castShadow position={[0, 5.2, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.5, 1, 1]}>
        <cylinderGeometry args={[6, 6, 14, 20, 1, false, 0, Math.PI]} /><meshStandardMaterial color="#7d8aa0" side={2} />
      </mesh>
      <mesh position={[0, 2.2, -6.05]}><boxGeometry args={[10, 4.4, 0.15]} /><meshStandardMaterial color="#47546b" /></mesh>
      <Label position={[0, 9, 0]} className="tag tag-grey" text="HANGAR" />
    </group>
  );
});

const Tower = memo(function Tower() {
  return (
    <group position={[34, 0, 24]}>
      <mesh castShadow position={[0, 6.5, 0]}><cylinderGeometry args={[1.2, 1.7, 13, 12]} /><meshStandardMaterial color="#e4e7ee" /></mesh>
      <mesh castShadow position={[0, 14, 0]}><cylinderGeometry args={[3, 2.2, 2.6, 12]} /><meshStandardMaterial color="#7fb8e8" transparent opacity={0.8} metalness={0.4} roughness={0.2} /></mesh>
      <mesh position={[0, 15.7, 0]}><coneGeometry args={[3.4, 1.2, 12]} /><meshStandardMaterial color="#ef4444" /></mesh>
      <Label position={[0, 18.5, 0]} className="tag tag-blue" text="CONTROL TOWER · KERNEL" />
    </group>
  );
});

const FuelStation = memo(function FuelStation() {
  const trucks = store.useSel((s) => s.snap?.resources.total[2] ?? 2);
  return (
    <group position={[-52, 0, 0]}>
      <mesh receiveShadow position={[0, 0.04, 0]}><boxGeometry args={[9, 0.08, 14]} /><meshStandardMaterial color="#aab1bd" /></mesh>
      {[-3.5, 3.5].map((z) => (
        <group key={z} position={[-1.5, 0, z]}>
          <mesh castShadow position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.5, 1.5, 4.5, 16]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
          <mesh position={[0, 1.6, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[1.52, 1.52, 0.7, 16]} /><meshStandardMaterial color="#ef4444" /></mesh>
        </group>
      ))}
      <Label position={[0, 5, 0]} className="tag tag-amber" text={`FUEL STATION · ${trucks} ${trucks === 1 ? "TRUCK" : "TRUCKS"}`} />
    </group>
  );
});

const CrewAndCargo = memo(function CrewAndCargo() {
  const crews = store.useSel((s) => s.snap?.resources.total[1] ?? 3);
  const crates = useMemo(() => [[0, .55, 0], [1.2, .55, 0], [0, .55, 1.2], [1.2, .55, 1.2], [.6, 1.65, .6], [-1.2, .55, 0.4]] as [number, number, number][], []);
  return (
    <group>
      <group position={[52, 0, -3]}>
        <mesh castShadow position={[0, 1.7, 0]}><boxGeometry args={[5, 3.4, 6]} /><meshStandardMaterial color="#f59e0b" /></mesh>
        <mesh position={[-2.55, 1.6, 0]}><boxGeometry args={[0.1, 1.6, 2]} /><meshStandardMaterial color="#fde68a" /></mesh>
        <Label position={[0, 5, 0]} className="tag tag-amber" text={`GROUND CREW · ${crews}`} />
      </group>
      <group position={[51, 0, 9]}>
        <mesh receiveShadow position={[0, 0.04, 0]}><boxGeometry args={[9, 0.08, 7]} /><meshStandardMaterial color="#aab1bd" /></mesh>
        <group position={[-1, 0, 0]}><Boxes items={crates} size={[1.1, 1.1, 1.1]} color="#b9854a" /></group>
        <Label position={[0, 3.6, 0]} className="tag tag-amber" text="CARGO DEPOT" />
      </group>
    </group>
  );
});

export const Buildings = memo(function Buildings() {
  return <group><Hangar x={-40} /><Hangar x={40} /><Tower /><FuelStation /><CrewAndCargo /></group>;
});
