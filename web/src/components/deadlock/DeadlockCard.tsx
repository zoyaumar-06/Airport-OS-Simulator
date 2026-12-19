import { AlertOctagon } from "lucide-react";
import { command, selectFlight, store } from "../../store/simulationStore";
import { RES_NAMES } from "../../types/simulation";

const W = 300, RES_X = [40, W - 40, W / 2];

/** Resource-allocation graph for the deadlocked flights. Solid = holds, dashed = is waiting for. */
export function DeadlockCard() {
  const snap = store.useSel((s) => s.snap);
  if (!snap || snap.deadlocked.length === 0) return null;
  const fs = snap.flights.filter((f) => snap.deadlocked.includes(f.pid)).slice(0, 6);
  const h = Math.max(120, fs.length * 30 + 6), mid = h / 2;
  const used = [0, 1, 2].filter((r) => fs.some((f) => f.held[r] || f.waitingFor === r));
  const resY = (r: number) => (r === 2 ? h - 14 : mid);
  const edge = (r: number, y: number) => {                     // [x at flight, y, x at resource, y]
    const side = RES_X[r] < W / 2 ? -1 : RES_X[r] > W / 2 ? 1 : 0;
    return [W / 2 + side * 17, y, RES_X[r] - side * 25, resY(r)] as const;
  };
  return (
    <section className="dead card" role="alert">
      <header><AlertOctagon size={17} /><b>Deadlock detected</b></header>
      <svg viewBox={`0 0 ${W} ${h}`} height={h}>
        <defs>
          {[["g", "#34d399"], ["r", "#f87171"]].map(([id, c]) => (
            <marker key={id} id={`ar-${id}`} markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0 0 7 3.5 0 7z" fill={c} /></marker>))}
        </defs>
        {fs.map((f, i) => {
          const y = 18 + i * 30;
          return (
            <g key={f.pid}>
              {[0, 1, 2].filter((r) => f.held[r]).map((r) => { const [a, b, c, d] = edge(r, y); return <line key={r} x1={c} y1={d} x2={a} y2={b} className="holds" markerEnd="url(#ar-g)" />; })}
              {f.waitingFor >= 0 && (() => { const [a, b, c, d] = edge(f.waitingFor, y); return <line x1={a} y1={b} x2={c} y2={d} className="wants" markerEnd="url(#ar-r)" />; })()}
              <g className="node" onClick={() => selectFlight(f.pid)}><circle cx={W / 2} cy={y} r={13} /><text x={W / 2} y={y + 4} textAnchor="middle">F{f.pid}</text></g>
            </g>
          );
        })}
        {used.map((r) => <g key={r} className="resNode"><rect x={RES_X[r] - 23} y={resY(r) - 13} width={46} height={26} rx={5} /><text x={RES_X[r]} y={resY(r) + 4} textAnchor="middle">{RES_NAMES[r]}</text></g>)}
      </svg>
      <p>{fs.map((f) => `F${f.pid}`).join(", ")} wait for each other in a circle. <span className="c-green">Solid</span>: holds. <span className="c-red">Dashed</span>: waits for.</p>
      <button className="btn danger wide" onClick={() => void command("recover")}>Recover: roll back the newest flight</button>
    </section>
  );
}
