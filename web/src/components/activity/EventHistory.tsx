import { X } from "lucide-react";
import { useState } from "react";
import { store } from "../../store/simulationStore";
import { FILTERS, filterMatches } from "../../utils/eventFormatters";
import { EventRow } from "./EventRow";

const PAGE = 120;

export function EventHistory({ onClose }: { onClose: () => void }) {
  const events = store.useSel((s) => s.events);
  const selected = store.useSel((s) => s.selectedSeq);
  const [filter, setFilter] = useState<string>("All");
  const [limit, setLimit] = useState(PAGE);
  const list = events.filter((e) => filterMatches(filter, e)).reverse();
  return (
    <section className="history card">
      <header><b>Event history</b><small>{list.length} events, newest first</small>
        <button className="btn icon ghost" onClick={onClose} aria-label="Close history"><X size={15} /></button></header>
      <div className="seg full">{FILTERS.map((f) => <button key={f} aria-pressed={filter === f} onClick={() => { setFilter(f); setLimit(PAGE); }}>{f}</button>)}</div>
      <div className="rows scroll">
        {list.slice(0, limit).map((e) => <EventRow key={e.seq} e={e} selected={e.seq === selected} />)}
        {!list.length && <p className="empty">No events of this kind yet.</p>}
        {list.length > limit && <button className="btn wide" onClick={() => setLimit(limit + PAGE)}>Show older events</button>}
      </div>
    </section>
  );
}
