import { useLayoutEffect, useRef } from "react";
import { store } from "../../store/simulationStore";

/** The kernel's own text log, unchanged. Stays at the bottom unless the user scrolls up. */
export function KernelLog() {
  const events = store.useSel((s) => s.events);
  const box = useRef<HTMLPreElement>(null), stick = useRef(true);
  useLayoutEffect(() => { if (stick.current && box.current) box.current.scrollTop = box.current.scrollHeight; }, [events]);
  return (
    <pre ref={box} className="klog" tabIndex={0} onScroll={(e) => { const b = e.currentTarget; stick.current = b.scrollHeight - b.scrollTop - b.clientHeight < 20; }}>
      {events.length ? events.slice(-200).map((e) => `[${e.tick}] ${e.text}`).join("\n") : "The kernel log is empty."}
    </pre>
  );
}
