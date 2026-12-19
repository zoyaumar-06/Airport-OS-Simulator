import { AlertOctagon, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { setPresentation, store } from "../../store/simulationStore";
import type { SimEvent } from "../../types/simulation";
import { RANK, eventMeta, oneLine } from "../../utils/eventFormatters";
import { CONCEPTS } from "../../utils/explanations";

const DWELL_MS = 5000;
const usable = (e: SimEvent) => e.type in RANK;

/** Shows one event at a time. Pausing the explanation does not pause the simulation. */
export function PresentationOverlay() {
  const { on, paused, seq } = store.useSel((s) => s.presentation);
  const events = store.useSel((s) => s.events);
  const dead = store.useSel((s) => s.snap?.deadlocked);
  const ev = seq == null ? undefined : events.find((e) => e.seq === seq);
  const shownAt = useRef(0);

  const show = (e: SimEvent, pause = paused) => {
    shownAt.current = performance.now();
    setPresentation({ seq: e.seq, paused: pause });
    if (e.pid >= 0) store.set({ highlight: { pid: e.pid, runway: e.runway, until: performance.now() + 3000 } });
  };

  useEffect(() => {
    if (!on || paused) return;
    const pick = () => {
      const { events: all, presentation: p } = store.get();
      const next = all.filter((e) => usable(e) && e.seq > (p.seq ?? -1)).slice(-30);
      const wait = ev ? DWELL_MS - (performance.now() - shownAt.current) : 0;
      if (wait > 0 || !next.length) return;
      const last = all.find((e) => e.seq === p.seq)?.type;
      const score = (e: SimEvent) => RANK[e.type] - (e.type === last ? 5 : 0);        // avoid the same topic twice in a row
      show(next.reduce((a, b) => (score(b) > score(a) ? b : a)));
    };
    pick();
    const id = setInterval(pick, 250);
    return () => clearInterval(id);
  });                                                      // re-armed each render; cheap, and always sees fresh state

  useEffect(() => {                                        // a new run cleared the old events
    if (on && seq != null && !ev) setPresentation({ seq: null });
  }, [on, seq, ev]);

  if (!on) return null;
  const list = events.filter(usable), i = list.findIndex((e) => e.seq === seq);
  const meta = ev && eventMeta(ev), concept = meta && CONCEPTS[meta.concept];
  const stuck = !paused && dead && dead.length > 0;          // a live deadlock takes over the card until it is resolved
  return (
    <section className="present card" aria-live="polite">
      {stuck ? (
        <div className="presentBody">
          <span className="presentIcon c-red" style={{ borderColor: "currentColor" }}><AlertOctagon size={22} /></span>
          <div><small>Happening now</small><h2>Deadlock Detected</h2><p className="what">{dead.map((p) => `F${p}`).join(", ")} are blocked, each waiting for the others.</p><p>{CONCEPTS.deadlock.short}</p></div>
        </div>
      ) : ev && meta && concept ? (
        <div key={ev.seq} className="presentBody">
          <span className="presentIcon" style={{ color: meta.color, borderColor: meta.color }}><meta.icon size={22} /></span>
          <div><small>Tick {ev.tick}, {concept.name}</small><h2>{meta.title}</h2><p className="what">{oneLine(ev)}</p><p>{concept.short}</p></div>
        </div>
      ) : <p className="empty">Press Play. Important events will appear here one at a time.</p>}
      <footer>
        <button className="btn icon" disabled={i <= 0} onClick={() => show(list[i - 1], true)} aria-label="Previous event"><ChevronLeft size={15} /></button>
        <button className="btn" onClick={() => { shownAt.current = performance.now(); setPresentation({ paused: !paused }); }}>
          {paused ? <Play size={14} /> : <Pause size={14} />}{paused ? "Resume explanations" : "Hold this explanation"}</button>
        <button className="btn icon" disabled={i < 0 || i >= list.length - 1} onClick={() => show(list[i + 1], true)} aria-label="Next event"><ChevronRight size={15} /></button>
        <button className="btn icon ghost" onClick={() => setPresentation({ on: false })} aria-label="Leave presentation mode"><X size={15} /></button>
      </footer>
    </section>
  );
}
