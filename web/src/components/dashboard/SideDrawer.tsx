import { ChevronLeft, ChevronRight, Cpu, HardDrive, KeyRound, ListTree, MemoryStick, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { memo, useState, type ComponentType } from "react";
import { DiskSchedulerVisualizer } from "../disk/DiskSchedulerVisualizer";
import { MemoryVisualizer } from "../memory/MemoryVisualizer";
import { ControlPanel } from "./ControlPanel";
import { ProcessMonitor } from "./ProcessMonitor";
import { ResourceMonitor } from "./ResourceMonitor";
import { SchedulerPanel } from "./SchedulerPanel";

const TABS: [string, LucideIcon, ComponentType][] = [
  ["Scheduler", Cpu, SchedulerPanel],
  ["Processes", ListTree, ProcessMonitor],
  ["Resources", KeyRound, ResourceMonitor],
  ["Memory", MemoryStick, MemoryVisualizer],
  ["Disk", HardDrive, DiskSchedulerVisualizer],
  ["Demos", SlidersHorizontal, ControlPanel],
];
const asked = new URLSearchParams(location.search).get("tab");           // ?tab=Memory opens that tab

/** Only the open tab is mounted, so hidden panels cost nothing. */
export const SideDrawer = memo(function SideDrawer() {
  const [tab, setTab] = useState(TABS.some((t) => t[0] === asked) ? asked! : "Scheduler");
  const [open, setOpen] = useState(true);
  const Panel = TABS.find((t) => t[0] === tab)![2];
  return (
    <aside className={`drawer ${open ? "" : "closed"}`}>
      <nav className="rail" role="tablist" aria-label="System panels">
        {TABS.map(([name, Icon]) => (
          <button key={name} role="tab" aria-selected={open && tab === name} onClick={() => { setOpen(!(open && tab === name)); setTab(name); }}>
            <Icon size={17} /><span>{name}</span>
          </button>
        ))}
        <button className="railToggle" onClick={() => setOpen(!open)} aria-label={open ? "Hide panel" : "Show panel"}>
          {open ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
      </nav>
      {open && <div className="drawerBody" role="tabpanel"><Panel /></div>}
    </aside>
  );
});
