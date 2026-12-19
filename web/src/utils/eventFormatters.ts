import {
  AlertOctagon, ArrowDownToLine, Ban, CheckCircle2, CircleSlash, Cpu, DoorOpen, HardDrive, KeyRound,
  Layers, Plane, PlaneTakeoff, Shield, Skull, Sparkles, type LucideIcon,
} from "lucide-react";
import type { EventCategory, SimEvent } from "../types/simulation";

// Colour language used everywhere: blue = scheduling/process, green = success,
// amber = waiting/requests, red = deadlock/termination, purple = AI, grey = kernel.
export const COLORS = {
  blue: "#5b9dff", green: "#34d399", amber: "#fbbf24", red: "#f87171", purple: "#a78bfa", grey: "#94a3b8",
};

interface Meta { title: string; icon: LucideIcon; color: string; concept: string }
const META: Record<string, Meta> = {
  process_created:       { title: "Process Created",     icon: Plane,          color: COLORS.blue,   concept: "process" },
  scheduler_selected:    { title: "Scheduler Selected",  icon: Cpu,            color: COLORS.blue,   concept: "scheduling" },
  resource_granted:      { title: "Resource Granted",    icon: KeyRound,       color: COLORS.green,  concept: "resource" },
  request_denied_unsafe: { title: "Request Held Back",   icon: Shield,         color: COLORS.amber,  concept: "banker" },
  process_preempted:     { title: "Process Preempted",   icon: ArrowDownToLine, color: COLORS.amber, concept: "preemption" },
  recovery_performed:    { title: "Deadlock Recovery",   icon: AlertOctagon,   color: COLORS.red,    concept: "recovery" },
  auto_decision:         { title: "Auto Scheduler",      icon: Sparkles,       color: COLORS.purple, concept: "auto" },
  flight_completed:      { title: "Process Completed",   icon: CheckCircle2,   color: COLORS.green,  concept: "completion" },
  flight_diverted:       { title: "Flight Diverted",     icon: PlaneTakeoff,   color: COLORS.amber,  concept: "diverted" },
  flight_killed:         { title: "Process Killed",      icon: Skull,          color: COLORS.red,    concept: "kill" },
  memory_full:           { title: "Memory Full",         icon: Layers,         color: COLORS.amber,  concept: "memory" },
  log:                   { title: "Kernel Message",      icon: CircleSlash,    color: COLORS.grey,   concept: "process" },
};
export function eventMeta(e: SimEvent): Meta {
  const m = META[e.type] ?? META.log;
  if (e.type === "scheduler_selected" && (e.scheduler === "AI" || e.scheduler === "AUTO"))
    return { ...m, color: COLORS.purple };
  return m;
}
export const CATEGORY_ICON: Record<EventCategory, LucideIcon> = {
  process: Plane, scheduling: Cpu, resources: KeyRound, deadlock: AlertOctagon, memory: HardDrive, kernel: DoorOpen,
};

const flight = (e: SimEvent) => (e.pid >= 0 ? `Flight F${e.pid}` : "A flight");
/** One-line, beginner-friendly sentence built only from the event's own fields. */
export function oneLine(e: SimEvent): string {
  switch (e.type) {
    case "process_created":       return `${flight(e)} entered the system and became a process (PID ${e.pid}).`;
    case "scheduler_selected":    return `${e.scheduler} chose PID ${e.pid} for runway ${e.runway}.`;
    case "resource_granted":      return `${flight(e)} was given a ${e.resource}.`;
    case "request_denied_unsafe": return `${flight(e)} must wait for a ${e.resource}: granting it now would be unsafe.`;
    case "process_preempted":     return `${flight(e)} lost runway ${e.runway} to an emergency (not terminated).`;
    case "recovery_performed":    return `${flight(e)} was rolled back and its resources released to break the deadlock.`;
    case "auto_decision":         return e.text.replace(/^AUTO:\s*/, "");
    case "flight_completed":      return `${flight(e)} finished; the kernel released everything it held.`;
    case "flight_diverted":       return `${flight(e)} ran out of fuel while circling and was diverted.`;
    case "flight_killed":         return `${flight(e)} was terminated by the user.`;
    case "memory_full":           return "No memory block was big enough, so admission was delayed.";
    default:                      return e.text;
  }
}

// Rare, interesting events beat routine ones when there is no room for all of them.
export const RANK: Record<string, number> = {
  recovery_performed: 10, process_preempted: 9, request_denied_unsafe: 8, flight_killed: 8, flight_diverted: 8,
  memory_full: 6, auto_decision: 5, scheduler_selected: 4, flight_completed: 3, resource_granted: 2, process_created: 1,
};

export const FILTERS = ["All", "Process", "Scheduling", "Resources", "Deadlock", "Memory"] as const;
export const filterMatches = (f: string, e: SimEvent) => f === "All" || e.cat === f.toLowerCase();

export const STATE_COLOR: Record<string, string> = {
  READY: "#5b9dff", CLEARED: "#22d3ee", RUNNING: "#34d399", WAITING: "#fbbf24",
  SERVICE: "#a3e635", DONE: "#94a3b8", DIVERTED: "#fb923c", KILLED: "#f87171",
};
export const CLASS_COLOR: Record<string, string> = { EMERGENCY: "#ef4444", SCHEDULED: "#3b82f6", CARGO: "#f59e0b" };
