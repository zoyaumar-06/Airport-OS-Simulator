import { command, selectFlight, store } from "../../store/simulationStore";
import { CLASS_COLOR } from "../../utils/eventFormatters";

const ALGOS: [string, string, string][] = [
  ["fcfs", "FCFS", "Earliest arrival goes first"],
  ["sjf", "SJF", "Shortest runway use goes first"],
  ["rr", "Round Robin", "Alternates landings and take-offs"],
  ["priority", "Priority", "Ranks by class, with aging"],
  ["ai", "AI", "Neural net predicts the cheapest choice"],
  ["auto", "Auto", "Simulates all of them, uses the cheapest"],
];
const ACTIVE: Record<string, string> = { FCFS: "fcfs", SJF: "sjf", RR: "rr", "ROUND ROBIN": "rr", PRIORITY: "priority", AI: "ai", AUTO: "auto" };

export function SchedulerPanel() {
  const snap = store.useSel((s) => s.snap);
  const map = store.useSel((s) => s.flightMap);
  const selected = store.useSel((s) => s.selectedPid);
  if (!snap) return <p className="empty">Waiting for the backend.</p>;
  const active = ACTIVE[snap.scheduler.toUpperCase()] ?? snap.scheduler.toLowerCase();
  // Same list the backend sent; longest wait first reads more naturally as a queue.
  const ready = snap.ready.map((r) => ({ ...r, f: map.get(r.pid) })).filter((r) => r.f).sort((a, b) => b.f!.wait - a.f!.wait);
  const min = Math.min(...snap.ready.map((r) => r.aiCost));
  return (
    <>
      <h3>CPU scheduler</h3>
      <div className="algos">
        {ALGOS.map(([id, name, hint]) => (
          <button key={id} title={hint} aria-pressed={active === id} className={id === "ai" || id === "auto" ? "ai" : ""} onClick={() => void command(`sched ${id}`)}>{name}</button>
        ))}
      </div>
      <p className="hint">{ALGOS.find((a) => a[0] === active)?.[2]}.</p>
      {snap.aging != null && (
        <label className="switch"><input type="checkbox" checked={snap.aging} onChange={(e) => void command(`aging ${e.target.checked ? "on" : "off"}`)} />
          <i />Aging <small>waiting raises priority</small></label>
      )}
      {snap.auto.active && <p className="note purple">{snap.auto.reason ? snap.auto.reason.replace(/^AUTO:\s*/, "") : "Decides at the next tick."}</p>}

      <h3>Runways (CPUs)</h3>
      <div className="runways">
        {snap.runways.map((pid, i) => {
          const f = map.get(pid);
          return (
            <button key={i} className={`rw ${f ? "busy" : ""}`} disabled={!f} onClick={() => selectFlight(pid)}>
              <small>Runway {i + 1}</small><b>{f ? `F${pid}` : "Free"}</b><span>{f ? (f.type === "ARR" ? "landing" : "take-off") : "idle"}</span>
            </button>
          );
        })}
      </div>

      <h3>Ready queue <em>{ready.length}</em></h3>
      {ready.length === 0 ? <p className="empty">No flight is waiting for a runway.</p> : (
        <table className="tbl"><thead><tr><th>Flight</th><th>Type</th><th>Wait</th><th>Fuel</th><th title="Cost the neural net predicts for picking this flight now; lower is better">AI cost</th></tr></thead>
          <tbody>{ready.map(({ pid, aiCost, f }) => (
            <tr key={pid} className={selected === pid ? "sel" : ""} onClick={() => selectFlight(pid)}>
              <td><i className="dot" style={{ background: CLASS_COLOR[f!.cls] }} />F{pid}</td><td>{f!.type === "ARR" ? "landing" : "take-off"}</td>
              <td className="num">{f!.wait}</td><td className={`num ${f!.type === "ARR" && f!.fuel < 8 ? "c-red" : ""}`}>{f!.type === "ARR" ? f!.fuel : "-"}</td>
              <td className={`num ${aiCost === min ? "c-purple" : ""}`}>{aiCost.toFixed(2)}</td>
            </tr>))}
          </tbody></table>
      )}
    </>
  );
}
