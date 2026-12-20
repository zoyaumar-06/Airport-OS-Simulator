import { Label } from "../../scene/Label";
import { memo, useMemo } from "react";
import { Boxes } from "../../scene/Instanced";
import { RUNWAYS } from "../../scene/layout";
import { store } from "../../store/simulationStore";

/** One runway. The lamps show the real mutex: red = locked by a flight's thread, amber = only assigned, green = free. */
export const Runway = memo(function Runway({ index }: { index: number }) {
  const rw = RUNWAYS[index];
  const holder = store.useSel((s) => s.snap?.runways[index] ?? -1);
  const locked = store.useSel((s) => (s.snap?.locks[index] ?? -1) >= 0);
  const lamp = locked ? "#ef4444" : holder >= 0 ? "#f59e0b" : "#22c55e";
  const dashes = useMemo(() => Array.from({ length: 22 }, (_, i) => [-48 + i * 4.6, 0.14, 0] as [number, number, number]), []);
  const lights = useMemo(() => Array.from({ length: 27 }, (_, i) => -52 + i * 4).flatMap((x) =>
    [[x, 0.16, 3.4], [x, 0.16, -3.4]] as [number, number, number][]), []);
  const bars = useMemo(() => [-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i) =>
    [s * 50.5, 0.14, -2.2 + i * 0.88] as [number, number, number])), []);
  return (
    <group position={[0, 0, rw.z]}>
      <mesh receiveShadow position={[0, 0.06, 0]}><boxGeometry args={[108, 0.12, 6.6]} /><meshStandardMaterial color="#383d49" /></mesh>
      <mesh position={[0, 0.13, 3]}><boxGeometry args={[106, 0.02, 0.18]} /><meshStandardMaterial color="#f4f4f4" /></mesh>
      <mesh position={[0, 0.13, -3]}><boxGeometry args={[106, 0.02, 0.18]} /><meshStandardMaterial color="#f4f4f4" /></mesh>
      <Boxes items={dashes} size={[2.4, 0.02, 0.28]} color="#f4f4f4" />
      <Boxes items={bars} size={[3, 0.02, 0.4]} color="#f4f4f4" />
      <Boxes items={lights} size={[0.3, 0.2, 0.3]} color="#fff3b0" emissive="#ffd84d" emissiveIntensity={0.9} />
      {[-57, 57].map((x) => (
        <mesh key={x} position={[x, 0.9, -4.2]}>
          <sphereGeometry args={[0.7, 12, 12]} />
          <meshStandardMaterial color={lamp} emissive={lamp} emissiveIntensity={0.9} />
        </mesh>
      ))}
      <Label position={[-57, 3, -4.2]} className={`tag ${locked ? "tag-red" : holder >= 0 ? "tag-amber" : "tag-green"}`}
        text={`RWY ${index + 1} ${holder < 0 ? "FREE" : `${locked ? "LOCKED" : "ASSIGNED"} · F${holder}`}`} />
    </group>
  );
});
