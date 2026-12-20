import { Lock, LockOpen, ShieldAlert, ShieldCheck } from "lucide-react";
import { command, selectFlight, store } from "../../store/simulationStore";
import { RES_NAMES, type Snapshot } from "../../types/simulation";

const LABEL = ["Gates", "Ground crews", "Fuel trucks"];

/** Producer-consumer: the radar thread fills this buffer, the kernel empties it. */
function RadarBuffer({ radar }: { radar: Snapshot["radar"] }) {
  return (
    <>
      <h3>Semaphores <em>radar buffer</em></h3>
      <div className="sems">
        <div><small>full (items ready)</small><b className="num">{radar.full}</b></div>
        <div><small>empty (free slots)</small><b className="num">{radar.empty}</b></div>
      </div>
      <div className="slots">
        {radar.slots.map((s, i) => (
          <span key={i} className={`slot ${s ? "filled" : ""} ${radar.full > 0 && i === radar.out ? "next" : ""}`}
            title={!s ? "Free slot" : s.end ? "End of the timetable" : `${s.type}, ${s.cls.toLowerCase()}, due at tick ${s.arrive}`}>
            {!s ? "" : s.end ? "end" : <>{s.type}<small>{s.arrive}</small></>}
          </span>
        ))}
      </div>
      <p className="hint">{radar.producerBlocked ? "Buffer full: the radar thread is waiting on empty." : radar.full ? "The radar thread has finished. The kernel is using up what is left." : "Every flight has been taken from the buffer."} The outlined slot is taken next; the number is its arrival tick.</p>
    </>
  );
}

export function ResourceMonitor() {
  const snap = store.useSel((s) => s.snap);
  if (!snap) return <p className="empty">Waiting for the backend.</p>;
  const { total } = snap.resources, safe = snap.banker_state.safe;
  return (
    <>
      <h3>Shared resources</h3>
      {LABEL.map((label, r) => {
        const units = snap.resources.units[r], waiting = snap.flights.filter((f) => f.waitingFor === r);
        return (
          <div className="res" key={r}>
            <div className="resHead"><b>{label}</b><span className="num">{total[r] - snap.resources.avail[r]} of {total[r]} in use</span></div>
            <div className="slots">
              {units.map((pid, i) => pid >= 0
                ? <button key={i} className="slot used" onClick={() => selectFlight(pid)}><small>{i + 1}</small>F{pid}</button>
                : <span key={i} className="slot"><small>{i + 1}</small>free</span>)}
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
        {snap.locks.map((owner, i) => (
          <div key={i} className={`rw ${owner >= 0 ? "busy" : ""}`}>
            <small>Runway {i + 1}</small><b>{owner >= 0 ? <Lock size={13} /> : <LockOpen size={13} />} {owner >= 0 ? `F${owner}` : "Unlocked"}</b>
            <span>{owner >= 0 ? "in critical section" : snap.runways[i] >= 0 ? `assigned to F${snap.runways[i]}` : "idle"}</span>
          </div>
        ))}
      </div>
      <p className="hint">Mutual exclusion violations: <b className={snap.stats.violations ? "c-red" : "c-green"}>{snap.stats.violations}</b></p>
      <RadarBuffer radar={snap.radar} />
    </>
  );
}
