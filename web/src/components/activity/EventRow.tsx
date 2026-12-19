import { memo } from "react";
import { selectEvent } from "../../store/simulationStore";
import type { SimEvent } from "../../types/simulation";
import { eventMeta, oneLine } from "../../utils/eventFormatters";

/** One event. Clicking it selects and highlights its aircraft. */
export const EventRow = memo(function EventRow({ e, selected }: { e: SimEvent; selected: boolean }) {
  const m = eventMeta(e);
  return (
    <button className={`event ${selected ? "sel" : ""}`} onClick={() => selectEvent(e.seq)} title={oneLine(e)}>
      <m.icon size={15} color={m.color} /><span className="num t">{e.tick}</span><b style={{ color: m.color }}>{m.title}</b><span className="txt">{oneLine(e)}</span>
    </button>
  );
});
