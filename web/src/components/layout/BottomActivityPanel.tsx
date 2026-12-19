import { History } from "lucide-react";
import { memo, useState, type ComponentType } from "react";
import { KernelLog } from "../activity/KernelLog";
import { LiveActivity } from "../activity/LiveActivity";
import { OSExplanation } from "../activity/OSExplanation";

const TABS: [string, ComponentType][] = [["Live activity", LiveActivity], ["OS explanation", OSExplanation], ["Kernel log", KernelLog]];

/** Fixed height, so switching tabs never resizes the 3D view. */
export const BottomActivityPanel = memo(function BottomActivityPanel({ history, onHistory }: { history: boolean; onHistory: () => void }) {
  const [tab, setTab] = useState(0);
  const Body = TABS[tab][1];
  return (
    <section className="bottom">
      <div className="tabs" role="tablist" aria-label="Activity">
        {TABS.map(([name], i) => <button key={name} role="tab" aria-selected={tab === i} onClick={() => setTab(i)}>{name}</button>)}
        <div className="spacer" />
        <button className={`btn small ${history ? "on" : ""}`} aria-pressed={history} onClick={onHistory}><History size={13} />History</button>
      </div>
      <div className="bottomBody" role="tabpanel"><Body /></div>
    </section>
  );
});
