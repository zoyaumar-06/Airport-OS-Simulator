import { selectFlight, store } from "../../store/simulationStore";
import { RES_NAMES } from "../../types/simulation";
import { CLASS_COLOR, STATE_COLOR } from "../../utils/eventFormatters";

const ORDER = ["READY", "CLEARED", "RUNNING", "WAITING", "SERVICE"];

/** The process table (the shell's `ps`), plus how many processes are in each state. */
export function ProcessMonitor() {
  const snap = store.useSel((s) => s.snap);
  const selected = store.useSel((s) => s.selectedPid);
  if (!snap) return <p className="empty">Waiting for the backend.</p>;
  return (
    <>
      <h3>Process states</h3>
      <div className="states">
        {ORDER.map((st) => (
          <div key={st} style={{ color: STATE_COLOR[st] }}><b className="num">{snap.flights.filter((f) => f.state === st).length}</b><small>{st}</small></div>
        ))}
      </div>
      <h3>Process table <em>{snap.flights.length}</em></h3>
      {snap.flights.length === 0 ? <p className="empty">{snap.finished ? "Every flight has finished." : "No flights yet. Press Play."}</p> : (
        <table className="tbl"><thead><tr><th>PID</th><th>Type</th><th>State</th><th>Wait</th><th>Holds</th></tr></thead>
          <tbody>{snap.flights.map((f) => (
            <tr key={f.pid} className={`${selected === f.pid ? "sel" : ""} ${snap.deadlocked.includes(f.pid) ? "dead" : ""}`} onClick={() => selectFlight(f.pid)}>
              <td><i className="dot" style={{ background: CLASS_COLOR[f.cls] }} title={f.cls} />F{f.pid}</td><td>{f.type}</td>
              <td style={{ color: STATE_COLOR[f.state] }}>{f.state}</td><td className="num">{f.wait}</td>
              <td>{RES_NAMES.filter((_, i) => f.held[i]).join(", ") || "-"}</td>
            </tr>))}
          </tbody></table>
      )}
      <div className="legend">{Object.entries(CLASS_COLOR).map(([c, col]) => <span key={c}><i className="dot" style={{ background: col }} />{c.toLowerCase()}</span>)}</div>
    </>
  );
}
