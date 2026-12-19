import { useMemo } from "react";
import { command, selectFlight, store } from "../../store/simulationStore";

const CELL_KB = 8, FITS = ["best", "worst", "next"];
const color = (pid: number) => `hsl(${(pid * 67) % 360} 62% 58%)`;

/** The kernel's memory map: each cell is 8 KB, coloured by the flight whose record lives there. */
export function MemoryVisualizer() {
  const mem = store.useSel((s) => s.snap?.memory);
  const selected = store.useSel((s) => s.selectedPid);
  const cells = useMemo(() => {
    const out: number[] = Array((mem?.totalKB ?? 1024) / CELL_KB).fill(-1);
    for (const b of mem?.blocks ?? []) if (b.pid >= 0) for (let a = b.start; a < b.start + b.size; a += CELL_KB) out[Math.floor(a / CELL_KB)] = b.pid;
    return out;
  }, [mem]);
  if (!mem) return <p className="empty">Waiting for the backend.</p>;
  const used = mem.totalKB - mem.freeKB, holes = mem.blocks.filter((b) => b.pid < 0);
  return (
    <>
      <h3>Placement strategy</h3>
      <div className="seg full">{FITS.map((f) => <button key={f} aria-pressed={mem.fit === f} onClick={() => void command(`mem ${f}`)}>{f} fit</button>)}</div>
      <h3>Memory map <em>1 cell = 8 KB</em></h3>
      <div className="memGrid">
        {cells.map((pid, i) => <i key={i} title={pid >= 0 ? `F${pid}` : "free"} className={pid >= 0 && pid === selected ? "sel" : ""}
          style={pid >= 0 ? { background: color(pid) } : undefined} onClick={() => pid >= 0 && selectFlight(pid)} />)}
      </div>
      <div className="facts">
        <div><small>Used</small><b className="num">{used} KB</b></div><div><small>Free</small><b className="num">{mem.freeKB} KB</b></div>
        <div><small>Largest hole</small><b className="num">{mem.largest} KB</b></div>
        <div><small>Fragmentation</small><b className={`num ${mem.fragmentation > 40 ? "c-amber" : ""}`}>{mem.fragmentation}%</b></div>
      </div>
      <h3>Blocks <em>{mem.blocks.length - holes.length} used, {holes.length} {holes.length === 1 ? "hole" : "holes"}</em></h3>
      <table className="tbl"><thead><tr><th>Owner</th><th>Start</th><th>Size</th></tr></thead>
        <tbody>{mem.blocks.map((b) => (
          <tr key={b.start} className={b.pid >= 0 && b.pid === selected ? "sel" : ""} onClick={() => b.pid >= 0 && selectFlight(b.pid)}>
            <td>{b.pid >= 0 ? <><i className="dot" style={{ background: color(b.pid) }} />F{b.pid}</> : <span className="muted">hole</span>}</td>
            <td className="num">{b.start}</td><td className="num">{b.size} KB</td></tr>))}
        </tbody></table>
    </>
  );
}
