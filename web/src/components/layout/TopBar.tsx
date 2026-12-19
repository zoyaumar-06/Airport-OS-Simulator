import { Camera, MonitorPlay, Plane } from "lucide-react";
import { memo } from "react";
import { resetCamera, setPresentation, setQuality, store, type Quality } from "../../store/simulationStore";
import { SimulationControls } from "../dashboard/SimulationControls";

const QUALITY: [Quality, string][] = [["low", "Low"], ["medium", "Med"], ["high", "High"]];

export const TopBar = memo(function TopBar() {
  const connected = store.useSel((s) => s.connected);
  const loaded = store.useSel((s) => !!s.snap);
  const playing = store.useSel((s) => s.playing);
  const finished = store.useSel((s) => !!s.snap?.finished);
  const tick = store.useSel((s) => s.snap?.tick ?? 0);
  const sched = store.useSel((s) => (s.snap?.auto.active ? `AUTO: ${s.snap.auto.algorithm.toUpperCase()}` : s.snap?.scheduler ?? "-"));
  const workload = store.useSel((s) => (s.scenario ? `${s.scenario} demo` : s.snap ? `${s.snap.workload.mode} #${s.snap.workload.seed}` : ""));
  const quality = store.useSel((s) => s.quality);
  const presenting = store.useSel((s) => s.presentation.on);
  const status = !connected ? (loaded ? "Disconnected" : "Connecting") : finished ? "Finished" : playing ? "Running" : "Paused";
  const ai = sched.startsWith("AUTO") || sched === "AI";
  return (
    <header className="topbar">
      <div className="logo"><span className="logoMark"><Plane size={16} /></span>AirportOS</div>
      <div className={`status st-${status.toLowerCase()}`}><i />{status}</div>
      <SimulationControls />
      <div className="readout"><small>Tick</small><b className="num">{tick}</b></div>
      <div className="readout"><small>Scheduler</small><b className={ai ? "c-purple" : "c-blue"}>{sched}</b></div>
      <div className="readout wideOnly"><small>Workload</small><b>{workload}</b></div>
      <div className="spacer" />
      <div className="seg" role="group" aria-label="Graphics quality">
        {QUALITY.map(([q, label]) => <button key={q} aria-pressed={quality === q} onClick={() => setQuality(q)}>{label}</button>)}
      </div>
      <button className="btn icon" onClick={resetCamera} title="Reset camera" aria-label="Reset camera"><Camera size={15} /></button>
      <button className={`btn ${presenting ? "on" : ""}`} aria-pressed={presenting}
        onClick={() => setPresentation({ on: !presenting, paused: false, seq: null })}><MonitorPlay size={15} />Present</button>
    </header>
  );
});
