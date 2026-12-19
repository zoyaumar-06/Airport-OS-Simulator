import { Label } from "../../scene/Label";
import { memo } from "react";
import { GATE_X } from "../../scene/layout";
import { store } from "../../store/simulationStore";
import { world } from "../../scene/world";

/** One gate: jet bridge plus a light that is red while the backend says a flight holds this gate. */
export const Gate = memo(function Gate({ index }: { index: number }) {
  const total = store.useSel((s) => s.snap?.resources.total[0] ?? 4);
  const pid = store.useSel((s) => (s.snap, world.actors.gates.slots[index] ?? -1));
  const open = index < total, busy = open && pid >= 0;
  const x = GATE_X[index];
  return (
    <group position={[x, 0, 0]}>
      <mesh castShadow position={[0, 2.6, 8.6]}><boxGeometry args={[2.2, 2, 5]} /><meshStandardMaterial color="#aeb8c8" /></mesh>
      <mesh position={[0, 1.3, 7.2]}><boxGeometry args={[0.5, 2.6, 0.5]} /><meshStandardMaterial color="#8793a6" /></mesh>
      <mesh position={[0, 4.1, 10.8]}>
        <sphereGeometry args={[0.45, 12, 12]} />
        <meshStandardMaterial color={!open ? "#64748b" : busy ? "#ef4444" : "#22c55e"} emissive={!open ? "#000" : busy ? "#ef4444" : "#22c55e"} emissiveIntensity={0.9} />
      </mesh>
      <Label position={[0, 5.4, 10.8]} className={`tag ${!open ? "tag-grey" : busy ? "tag-red" : "tag-green"}`}
        text={`GATE ${index + 1}${!open ? " CLOSED" : busy ? ` · F${pid}` : ""}`} />
    </group>
  );
});

export const Terminal = memo(function Terminal() {
  return (
    <group>
      <mesh castShadow receiveShadow position={[0, 2.5, 15]}><boxGeometry args={[58, 5, 8]} /><meshStandardMaterial color="#e6e9f0" /></mesh>
      <mesh castShadow position={[0, 5.3, 14.2]}><boxGeometry args={[60, 0.6, 10.5]} /><meshStandardMaterial color="#4b5d84" /></mesh>
      <mesh position={[0, 2.3, 10.95]}><boxGeometry args={[54, 2.4, 0.15]} /><meshStandardMaterial color="#7fb8e8" transparent opacity={0.75} metalness={0.4} roughness={0.15} /></mesh>
      <mesh position={[0, 3.9, 10.96]}><boxGeometry args={[54, 0.18, 0.12]} /><meshStandardMaterial color="#2563eb" emissive="#2563eb" emissiveIntensity={0.5} /></mesh>
      {GATE_X.map((_, i) => <Gate key={i} index={i} />)}
      <Label position={[0, 7.4, 14]} className="tag tag-blue" text="AIRPORT TERMINAL" />
    </group>
  );
});
