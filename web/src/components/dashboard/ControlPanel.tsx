import { Siren } from "lucide-react";
import { useState, type FormEvent } from "react";
import { command, runDemo, store } from "../../store/simulationStore";

// Each demo is just a list of ordinary shell commands; the backend does the rest.
const DEMOS: [string, string, string[]][] = [
  ["Deadlock", "Banker off: four flights block each other", ["banker off", "scenario deadlock"]],
  ["Deadlock avoided", "Same flights with the Banker on", ["banker on", "scenario deadlock"]],
  ["Starvation", "Priority without aging", ["sched priority", "aging off", "scenario starvation"]],
  ["Aging fixes it", "Same flights with aging on", ["sched priority", "aging on", "scenario starvation"]],
  ["Preemption", "An emergency takes a cleared runway", ["sched priority", "aging on", "scenario preempt"]],
  ["Runway mutex", "Four arrivals compete for two locks", ["scenario mutex"]],
];

export function ControlPanel() {
  const mode = store.useSel((s) => s.snap?.workload.mode);
  const seed = store.useSel((s) => s.snap?.workload.seed ?? 1);
  const off = store.useSel((s) => !s.connected);
  const out = store.useSel((s) => s.shellOut);
  const [line, setLine] = useState("");
  const [newSeed, setNewSeed] = useState("");
  const submit = (e: FormEvent) => { e.preventDefault(); if (line.trim()) { void command(line.trim()); setLine(""); } };
  return (
    <>
      <button className="btn danger wide" disabled={off} onClick={() => void command("emergency")}><Siren size={16} />Send an emergency flight</button>
      <h3>Workload</h3>
      <div className="row">
        <div className="seg">{["quiet", "mixed", "rush"].map((m) => <button key={m} aria-pressed={mode === m} onClick={() => void runDemo([`workload ${m}`], false)}>{m}</button>)}</div>
        <form className="seed" onSubmit={(e) => { e.preventDefault(); if (/^\d+$/.test(newSeed)) void runDemo([`reset ${newSeed}`], false); }}>
          <label>Seed <input inputMode="numeric" value={newSeed} placeholder={String(seed)} onChange={(e) => setNewSeed(e.target.value)} /></label>
        </form>
      </div>
      <h3>One-click demos</h3>
      <div className="demos">
        {DEMOS.map(([name, hint, cmds]) => <button key={name} disabled={off} onClick={() => void runDemo(cmds)}><b>{name}</b><small>{hint}</small></button>)}
      </div>
      <h3>Shell</h3>
      <form className="shell" onSubmit={submit}><span>airport&gt;</span>
        <input value={line} onChange={(e) => setLine(e.target.value)} placeholder="help" aria-label="Shell command" spellCheck={false} autoComplete="off" /></form>
      <pre className="shellOut">{out}</pre>
    </>
  );
}
