import { store } from "../../store/simulationStore";
import { RANK } from "../../utils/eventFormatters";
import { EventRow } from "./EventRow";

/** Three recent events, newest on top. A busy tick logs more than three, so the important ones win; History has them all. */
export function LiveActivity() {
  const events = store.useSel((s) => s.events);
  const selected = store.useSel((s) => s.selectedSeq);
  const shown = events.filter((e, i, all) => e.type in RANK && !(e.type === "memory_full" && all.slice(i + 1, i + 12).some((x) => x.type === "memory_full"))), now = shown.at(-1)?.tick ?? 0;
  const recent = shown.slice(-40).filter((e) => e.tick >= now - 2);
  const last = (recent.length >= 3 ? [...recent].sort((a, b) => RANK[b.type] - RANK[a.type] || b.seq - a.seq).slice(0, 3) : shown.slice(-3))
    .sort((a, b) => b.seq - a.seq);
  if (!last.length) return <p className="empty">Nothing has happened yet. Press Play to start the airport.</p>;
  return <div className="rows">{last.map((e) => <EventRow key={e.seq} e={e} selected={e.seq === selected} />)}</div>;
}
