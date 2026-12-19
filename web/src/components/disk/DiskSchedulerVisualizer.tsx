import gsap from "gsap";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { store } from "../../store/simulationStore";

const ALGS = ["FCFS", "SCAN", "C-SCAN", "LOOK"];
const W = 280, H = 190, PAD = 12, MAX = 199;
const X = (cyl: number) => PAD + (cyl / MAX) * (W - 2 * PAD);

/** Replays the visit order the backend computed. Across = cylinder, down = time. */
export function DiskSchedulerVisualizer() {
  const disk = store.useSel((s) => s.snap?.disk);
  const [alg, setAlg] = useState("LOOK");
  const [run, setRun] = useState(0);
  const head = useRef<SVGCircleElement>(null), line = useRef<SVGPolylineElement>(null);
  const key = disk ? disk.paths[alg].join(",") : "";                     // replay only when the queue really changes

  const stops = key ? [disk!.head, ...key.split(",").map(Number)] : [];
  const pts = stops.map((c, i) => [X(c), 16 + (i * (H - 32)) / Math.max(1, stops.length - 1)]);

  useEffect(() => {
    if (pts.length < 2 || !head.current || !line.current) return;
    const len = line.current.getTotalLength();
    const tl = gsap.timeline({ defaults: { ease: "none" } });
    tl.fromTo(line.current, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 4 }, 0);
    const o = { d: 0 };
    tl.to(o, { d: len, duration: 4, onUpdate: () => {
      const p = line.current?.getPointAtLength(o.d);
      if (p && head.current) { head.current.setAttribute("cx", String(p.x)); head.current.setAttribute("cy", String(p.y)); }
    } }, 0);
    return () => { tl.kill(); };
  }, [key, alg, run]);                                                   // eslint-disable-line react-hooks/exhaustive-deps

  if (!disk) return <p className="empty">Waiting for the backend.</p>;
  if (!disk.queue.length) return <><h3>Disk scheduling</h3><p className="empty">The request queue is empty. Flights add a request when they are admitted.</p></>;
  const worst = Math.max(...Object.values(disk.movement)), best = Math.min(...Object.values(disk.movement));
  return (
    <>
      <h3>Disk scheduling</h3>
      <div className="seg full">{ALGS.map((a) => <button key={a} aria-pressed={alg === a} onClick={() => setAlg(a)}>{a}</button>)}</div>
      <div className="diskBox">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${alg} head path: ${stops.join(", ")}`}>
          {[0, 50, 100, 150, 199].map((c) => <g key={c}><line x1={X(c)} x2={X(c)} y1={12} y2={H - 8} className="grid" /><text x={X(c)} y={8} textAnchor="middle">{c}</text></g>)}
          <polyline ref={line} points={pts.map((p) => p.join(",")).join(" ")} className="path" />
          {pts.map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r={2.6} className={i === 0 ? "start" : "stop"} />
              <text x={x > W - 40 ? x - 6 : x + 6} y={y + 3} textAnchor={x > W - 40 ? "end" : "start"} className="val">{stops[i]}</text></g>
          ))}
          <circle ref={head} r={5} cx={pts[0]?.[0]} cy={pts[0]?.[1]} className="head" />
        </svg>
        <button className="btn icon replay" onClick={() => setRun(run + 1)} title="Replay" aria-label="Replay"><RotateCcw size={13} /></button>
      </div>
      <h3>Total head movement <em>cylinders</em></h3>
      <div className="bars">
        {ALGS.map((a) => (
          <button key={a} onClick={() => setAlg(a)} className={disk.movement[a] === best ? "best" : ""}>
            <span>{a}</span><i><i style={{ width: `${(disk.movement[a] / worst) * 100}%` }} /></i><b className="num">{disk.movement[a]}</b>
          </button>
        ))}
      </div>
      <p className="hint">Head starts at cylinder {disk.head}. Requests in arrival order: {disk.queue.join(", ")}.</p>
    </>
  );
}
