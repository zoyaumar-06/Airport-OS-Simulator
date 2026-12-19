import { Lock, LockOpen, ShieldAlert, ShieldCheck } from "lucide-react";
import { command, selectFlight, store } from "../../store/simulationStore";
import { RES_NAMES } from "../../types/simulation";

const LABEL = ["Gates", "Ground crews", "Fuel trucks"];

export function ResourceMonitor() {
  const snap = store.useSel((s) => s.snap);
  if (!snap) return <p className="empty">Waiting for the backend.</p>;
  const { total } = snap.resources, safe = snap.banker_state.safe;
  return (
    <>
      <h3>Shared resources</h3>
      {LABEL.map((label, r) => {
        const holders = snap.flights.filter((f) => f.held[r] > 0), waiting = snap.flights.filter((f) => f.waitingFor === r);
        return (
          <div className="res" key={r}>
            <div className="resHead"><b>{label}</b><span className="num">{total[r] - snap.resources.avail[r]} of {total[r]} in use</span></div>
            <div className="slots">
              {Array.from({ length: total[r] }, (_, i) => holders[i]
                ? <button key={i} className="slot used" onClick={() => selectFlight(holders[i].pid)}>F{holders[i].pid}</button>
                : <span key={i} className="slot">free</span>)}
            </div>
            {waiting.length > 0 && <small className="waiting">Waiting for a {RES_NAMES[r]}: {waiting.map((f) => `F${f.pid}`).join(", ")}</small>}
          </div>
        );
      })}

      <h3>Banker's algorithm</h3>
      <div className={`verdict ${safe ? "ok" : "bad"}`}>
        {safe ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
        <div><b>{safe ? "Safe state" : "Unsafe state"}</b><small>{safe ? "An order exists in which every flight can finish." : "No order guarantees that every flight can finish."}</small></div>
      </div>
      <label className="switch"><input type="checkbox" checked={snap.banker} onChange={(e) => void command(`banker ${e.target.checked ? "on" : "off"}`)} />
        <i />Check before granting <small>{snap.banker ? "deadlock avoided" : "deadlock possible"}</small></label>

      <h3>Runway mutexes</h3>
      <div className="runways">
        {snap.runways.map((pid, i) => (
          <div key={i} className={`rw ${pid >= 0 ? "busy" : ""}`}>
            <small>Runway {i + 1}</small><b>{pid >= 0 ? <Lock size={13} /> : <LockOpen size={13} />} {pid >= 0 ? `F${pid}` : "Free"}</b>
          </div>
        ))}
      </div>
      <p className="hint">Mutual exclusion violations: <b className={snap.stats.violations ? "c-red" : "c-green"}>{snap.stats.violations}</b></p>
    </>
  );
}
