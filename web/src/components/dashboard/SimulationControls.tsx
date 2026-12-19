import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { memo } from "react";
import { runDemo, setPlaying, setSpeed, stepOnce, store } from "../../store/simulationStore";

const SPEEDS = [0.5, 1, 2, 4, 8];

/** Reloads the same workload: same seed and mode, so the run repeats exactly. */
export const resetRun = () => {
  const w = store.get().snap?.workload;
  return runDemo([w ? `reset ${w.seed} ${w.mode}` : "reset"], false);
};

export const SimulationControls = memo(function SimulationControls() {
  const playing = store.useSel((s) => s.playing);
  const speed = store.useSel((s) => s.speed);
  const off = store.useSel((s) => !s.connected);
  const finished = store.useSel((s) => !!s.snap?.finished);
  return (
    <div className="controls">
      <button className="btn primary play" disabled={off || finished} onClick={() => void setPlaying(!playing)} title="Space">
        {playing ? <Pause size={15} /> : <Play size={15} />}{playing ? "Pause" : "Play"}
      </button>
      <button className="btn icon" disabled={off || playing || finished} onClick={() => void stepOnce()} title="Advance one tick" aria-label="Advance one tick"><StepForward size={15} /></button>
      <button className="btn icon" disabled={off} onClick={() => void resetRun()} title="Reset this workload" aria-label="Reset this workload"><RotateCcw size={15} /></button>
      <div className="seg" role="group" aria-label="Simulation speed">
        {SPEEDS.map((v) => <button key={v} aria-pressed={speed === v} onClick={() => setSpeed(v)}>{v}×</button>)}
      </div>
    </div>
  );
});
