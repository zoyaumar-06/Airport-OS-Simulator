import { Focus, X } from "lucide-react";
import { command, selectFlight, setCameraPreset, store } from "../../store/simulationStore";
import { RES_NAMES, type Flight } from "../../types/simulation";
import { CLASS_COLOR, STATE_COLOR } from "../../utils/eventFormatters";

/** What the flight is doing and why, worded from its backend fields only. */
function explain(f: Flight, dead: boolean): string {
  if (dead) return "Deadlocked: it waits for something another blocked flight holds.";
  switch (f.state) {
    case "READY": return f.type === "ARR" ? "Circling until the scheduler gives it a runway." : "Loaded and waiting for the scheduler to give it a runway.";
    case "CLEARED": return `On its way to runway ${f.runway + 1}. An emergency could still take the runway.`;
    case "RUNNING": return `On runway ${f.runway + 1}, holding its mutex. It cannot be interrupted now.`;
    case "WAITING": return f.waitingFor >= 0 ? `Blocked: waiting for a ${RES_NAMES[f.waitingFor]}.` : "Waiting for its next step.";
    case "SERVICE": return "At the gate being serviced by the crew.";
    default: return "";
  }
}

export function AircraftInspector() {
  const pid = store.useSel((s) => s.selectedPid);
  const f = store.useSel((s) => (s.selectedPid == null ? undefined : s.flightMap.get(s.selectedPid)));
  const units = store.useSel((s) => s.snap?.resources.units);
  const dead = store.useSel((s) => s.selectedPid != null && !!s.snap?.deadlocked.includes(s.selectedPid));
  if (pid == null) return null;
  return (
    <section className="inspector card">
      <header>
        <i className="dot" style={{ background: f ? CLASS_COLOR[f.cls] : "#94a3b8" }} /><b>Flight F{pid}</b>
        {f && <span className="chip" style={{ color: STATE_COLOR[f.state] }}>{f.state}</span>}
        <button className="btn icon ghost" onClick={() => selectFlight(null)} aria-label="Close"><X size={14} /></button>
      </header>
      {!f ? <p>This process has ended. Its resources and memory were released.</p> : <>
        <p>{explain(f, dead)}</p>
        <dl>
          <dt>Process</dt><dd>PID {f.pid}, {f.type === "ARR" ? "arrival" : "departure"}</dd>
          <dt>Class</dt><dd>{f.cls.toLowerCase()}</dd>
          <dt>Waited</dt><dd>{f.wait} for runway, {f.gateWait} for gate</dd>
          {f.type === "ARR" && <><dt>Fuel</dt><dd className={f.state === "READY" && f.fuel < 8 ? "c-red" : ""}>{f.fuel} ticks</dd></>}
          <dt>Holds</dt><dd>{RES_NAMES.filter((_, i) => f.held[i]).map((n) => `${n} ${(units?.[RES_NAMES.indexOf(n)].indexOf(f.pid) ?? 0) + 1}`).join(", ") || "nothing"}</dd>
          <dt>Max need</dt><dd>{RES_NAMES.filter((_, i) => f.need[i]).join(", ")}</dd>
          <dt>Memory</dt><dd>{f.recordKB} KB</dd>
        </dl>
        <div className="row">
          <button className="btn" onClick={() => setCameraPreset("follow")}><Focus size={14} />Follow</button>
          <button className="btn danger" disabled={f.state === "RUNNING"} title={f.state === "RUNNING" ? "It is inside its critical section" : ""} onClick={() => void command(`kill ${f.pid}`)}>Kill process</button>
        </div>
      </>}
    </section>
  );
}
