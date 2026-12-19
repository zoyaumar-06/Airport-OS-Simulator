import { useFrame, useThree } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const v = new THREE.Vector3();

interface Props { position: [number, number, number]; className: string; text: string; lead?: string; leadColor?: string; color?: string; layer?: number }

/** A text label pinned to a 3D point. Plain DOM moved with a transform, so it never triggers a React render while moving. */
export const Label = memo(function Label({ position, className, text, lead, leadColor, color, layer = 1 }: Props) {
  const anchor = useRef<THREE.Group>(null!);
  const { gl, camera, size } = useThree();
  const el = useMemo(() => {
    const d = document.createElement("div");
    d.append(document.createElement("b"), document.createElement("span"));
    return d;
  }, []);

  useEffect(() => { gl.domElement.parentElement!.appendChild(el); return () => el.remove(); }, [el, gl]);
  useLayoutEffect(() => {
    const [b, s] = el.children as unknown as [HTMLElement, HTMLElement];
    el.className = `label ${className}`; el.style.zIndex = String(layer); el.style.borderColor = color ?? "";
    b.hidden = !lead; b.textContent = lead ?? ""; b.style.borderColor = leadColor ?? "";
    s.textContent = text; s.style.color = color ?? "";
  }, [el, className, text, lead, leadColor, color, layer]);

  useFrame(() => {
    anchor.current.getWorldPosition(v).project(camera);
    const hidden = v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1;
    el.style.display = hidden ? "none" : "";
    if (!hidden) el.style.transform = `translate(${((v.x + 1) * size.width / 2).toFixed(1)}px, ${((1 - v.y) * size.height / 2).toFixed(1)}px) translate(-50%, -50%)`;
  });
  return <group ref={anchor} position={position} />;
});
