import { memo } from "react";
import { setCameraPreset, store } from "../../store/simulationStore";

const VIEWS = ["overview", "runways", "gates", "tower"];

/** Run statistics on the left, camera views on the right. */
export const StageOverlay = memo(function StageOverlay() {
  const st = store.useSel((s) => s.snap?.stats);
  const view = store.useSel((s) => s.cameraPreset.name);
  return (
    <>
      {st && <div className="hud">
        <div><small>Done</small><b className="num">{st.done}</b></div>
        <div><small>Avg wait</small><b className="num">{st.avgWait.toFixed(1)}</b></div>
        <div><small>Max wait</small><b className="num">{st.maxWait}</b></div>
        <div><small>Diverted</small><b className={`num ${st.diverted ? "c-red" : ""}`}>{st.diverted}</b></div>
        <div><small>Runway use</small><b className="num">{st.runwayUse}%</b></div>
        <div title="Total cost: waiting, emergency waiting and diversions combined. Lower is better."><small>Cost</small><b className="num">{Math.round(st.cost)}</b></div>
      </div>}
      <div className="seg views" role="group" aria-label="Camera view">
        {VIEWS.map((v) => <button key={v} aria-pressed={view === v} onClick={() => setCameraPreset(v)}>{v}</button>)}
      </div>
    </>
  );
});

export function DisconnectedBanner() {
  const off = store.useSel((s) => !s.connected && s.error != null);
  if (!off) return null;
  return (
    <div className="offline card" role="alert"><b>Backend disconnected</b>
      <p>The simulation lives in the C++ server, so nothing can move without it. Start it, and this page reconnects by itself:</p>
      <code>core\server.exe</code></div>
  );
}
