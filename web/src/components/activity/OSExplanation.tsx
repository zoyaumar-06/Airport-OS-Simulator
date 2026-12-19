import { useEffect, useState } from "react";
import { store } from "../../store/simulationStore";
import { eventMeta, oneLine } from "../../utils/eventFormatters";
import { CONCEPTS, CONCEPT_CHIPS } from "../../utils/explanations";

/** Explains the selected event (or the newest one), or any concept picked from the chips. */
export function OSExplanation() {
  const events = store.useSel((s) => s.events);
  const seq = store.useSel((s) => s.selectedSeq);
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { if (seq != null) setPick(null); }, [seq]);
  const ev = (seq != null ? events.find((e) => e.seq === seq) : undefined) ?? events.filter((e) => e.type !== "log").at(-1);
  const dead = store.useSel((s) => !!s.snap?.deadlocked.length) && seq == null;      // a live deadlock outranks routine events
  const key = pick ?? (dead ? "deadlock" : ev ? eventMeta(ev).concept : "process"), c = CONCEPTS[key];
  return (
    <div className="explain">
      <div className="chips">{CONCEPT_CHIPS.map((k) => <button key={k} aria-pressed={key === k} onClick={() => setPick(pick === k ? null : k)}>{k}</button>)}</div>
      <div className="explainText"><h4>{c.name}</h4><p>{!pick && !dead && ev && <b>{oneLine(ev)} </b>}{c.short}</p></div>
      <p className="more">{c.more}</p>
    </div>
  );
}
