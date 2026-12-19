import { OrbitControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import type { PerspectiveCamera } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { world } from "../../scene/world";
import { store } from "../../store/simulationStore";

type V = [number, number, number];
export const PRESETS: Record<string, { pos: V; target: V }> = {
  // seen from the airside: runways in front, gates and the terminal glass behind them
  overview: { pos: [-24, 76, -114], target: [0, 0, -15] },
  runways:  { pos: [-62, 24, -78], target: [0, 0, -32] },
  gates:    { pos: [-16, 20, -38], target: [-2, 1, 3] },
  tower:    { pos: [48, 26, 46], target: [-4, 0, -18] },
};

/** Orbit / zoom / pan with limits, plus smooth GSAP moves to camera presets. */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const preset = store.useSel((s) => s.cameraPreset);

  useEffect(() => {                                          // narrow window: widen the lens so both runway ends stay visible
    camera.fov = (2 * Math.atan(Math.tan(Math.PI * 16 / 180) * Math.max(1, 2.1 / aspect)) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }, [camera, aspect]);

  useEffect(() => {
    const p = PRESETS[preset.name], c = controls.current;
    if (!p || !c) return;
    const tl = gsap.timeline({ defaults: { duration: preset.n === 0 ? 0 : 1.1, ease: "power2.inOut" } });
    tl.to(camera.position, { x: p.pos[0], y: p.pos[1], z: p.pos[2] }, 0)
      .to(c.target, { x: p.target[0], y: p.target[1], z: p.target[2], onUpdate: () => c.update() }, 0);
    return () => { tl.kill(); };
  }, [preset, camera]);

  useFrame((_, dt) => {
    const c = controls.current; if (!c) return;
    if (preset.name === "follow") {                          // glide along with the selected aircraft
      const a = world.actors.actors.get(store.get().selectedPid ?? -1);
      if (a) { const step = a.pos.clone().sub(c.target).multiplyScalar(1 - Math.exp(-4 * dt)); c.target.add(step); camera.position.add(step); }
      return;
    }
    // keep the airport in view
    c.target.x = Math.max(-70, Math.min(70, c.target.x));
    c.target.z = Math.max(-60, Math.min(40, c.target.z));
    c.target.y = Math.max(0, Math.min(10, c.target.y));
  });
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} target={PRESETS.overview.target}
    minDistance={16} maxDistance={200} minPolarAngle={0.15} maxPolarAngle={Math.PI * 0.47} />;
}
