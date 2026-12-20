// Shapes of the JSON the C++ server returns from GET /state (see core/server.cpp).
export type ResVec = [number, number, number];            // gate, crew, truck
export const RES_NAMES = ["gate", "crew", "truck"] as const;

export type FlightState =
  | "READY" | "CLEARED" | "RUNNING" | "WAITING" | "SERVICE" | "DONE" | "DIVERTED" | "KILLED";
export type FlightClass = "EMERGENCY" | "SCHEDULED" | "CARGO";

export interface Flight {
  pid: number;
  type: "ARR" | "DEP";
  cls: FlightClass;
  state: FlightState;
  wait: number;
  gateWait: number;
  fuel: number;
  remaining: number;
  runway: number;            // -1 = none
  serviceTime: number;
  recordKB: number;
  waitingFor: number;        // resource index the flight is blocked on, -1 = none
  held: ResVec;
  need: ResVec;
}

export type EventCategory = "process" | "scheduling" | "resources" | "deadlock" | "memory" | "kernel";
export interface SimEvent {
  seq: number;
  tick: number;
  type: string;              // process_created, scheduler_selected, resource_granted, ...
  cat: EventCategory;
  pid: number;               // -1 = none
  runway: number;            // -1 = none; 1-based, as printed in the kernel log
  resource: string;
  scheduler: string;
  text: string;              // the kernel's own log line
}

export interface Snapshot {
  generation: number;
  tick: number;
  finished: boolean;
  scheduler: string;
  banker: boolean;
  aging: boolean | null;
  workload: { mode: string; seed: number };
  stats: {
    avgWait: number; maxWait: number; emergWait: number; diverted: number;
    done: number; runwayUse: number; cost: number; violations: number;
  };
  auto: { active: boolean; algorithm: string; reason: string };
  flights: Flight[];
  runways: [number, number];
  locks: [number, number];   // PID whose thread holds each runway mutex, -1 = unlocked
  radar: {                   // bounded buffer between the radar thread and the kernel
    slots: ({ type: "ARR" | "DEP"; cls: FlightClass; arrive: number; end?: undefined } | { end: true } | null)[];
    in: number; out: number; full: number; empty: number; producerBlocked: boolean;
  };
  resources: { total: ResVec; avail: ResVec; units: [number[], number[], number[]]; names: string[] };   // units[r][i] = PID using unit i
  banker_state: { safe: boolean };
  ready: { pid: number; aiCost: number }[];
  memory: {
    fit: string; totalKB: number; freeKB: number; largest: number; fragmentation: number;
    blocks: { start: number; size: number; pid: number }[];
  };
  disk: { head: number; queue: number[]; movement: Record<string, number>; paths: Record<string, number[]> };
  deadlocked: number[];
  eventSeq: number;
  events: SimEvent[];
}
