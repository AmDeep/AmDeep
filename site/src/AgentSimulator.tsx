import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Pause, Play, RotateCcw, StepForward } from "lucide-react";
import { defaultToolForTask, simulateAgentRun, type AgentToolId } from "./labLogic";

const ArchitectureFlow = lazy(() => import("./ArchitectureFlow"));

export function AgentSimulator() {
  const [task, setTask] = useState<"retrieve" | "validate" | "summarize">("retrieve");
  const [tool, setTool] = useState<AgentToolId>("search_local_corpus");
  const [permissionGranted, setPermissionGranted] = useState(true);
  const [failFirstAttempt, setFailFirstAttempt] = useState(false);
  const [maxRetries, setMaxRetries] = useState(1);
  const [visibleCount, setVisibleCount] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [activeNode, setActiveNode] = useState("request");
  const events = useMemo(
    () => simulateAgentRun({ task, tool, permissionGranted, failFirstAttempt, maxRetries }),
    [failFirstAttempt, maxRetries, permissionGranted, task, tool],
  );

  useEffect(() => {
    setVisibleCount(1);
    setPlaying(false);
  }, [events]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setVisibleCount((count) => {
        if (count >= events.length) {
          setPlaying(false);
          return count;
        }
        return count + 1;
      });
    }, 780);
    return () => window.clearInterval(timer);
  }, [events.length, playing]);

  const visibleEvents = events.slice(0, visibleCount);
  const nextEvent = visibleEvents.at(-1);

  return (
    <div className="il-workbench il-agent-workbench">
      <div className="il-workbench__heading">
        <div>
          <span>DETERMINISTIC AGENT SIMULATOR</span>
          <h4>Test the permission gate, tool result, retries, and postconditions.</h4>
        </div>
        <span className="il-local-badge">Browser-only replay</span>
      </div>
      <div className="il-agent-controls">
        <label>
          Task
          <select
            value={task}
            onChange={(event) => {
              const nextTask = event.currentTarget.value as typeof task;
              setTask(nextTask);
              setTool(defaultToolForTask[nextTask]);
            }}
          >
            <option value="retrieve">Retrieve local evidence</option>
            <option value="validate">Validate joint proposal</option>
            <option value="summarize">Summarize source evidence</option>
          </select>
        </label>
        <label>
          Available tool
          <select value={tool} onChange={(event) => setTool(event.currentTarget.value as AgentToolId)}>
            <option value="search_local_corpus">Search local corpus</option>
            <option value="validate_joint_limits">Validate joint limits</option>
            <option value="extract_local_evidence">Extract local evidence</option>
          </select>
        </label>
        <label className="il-toggle">
          Permission granted
          <input type="checkbox" checked={permissionGranted} onChange={(event) => setPermissionGranted(event.currentTarget.checked)} />
        </label>
        <label className="il-toggle">
          Inject one transient failure
          <input type="checkbox" checked={failFirstAttempt} onChange={(event) => setFailFirstAttempt(event.currentTarget.checked)} />
        </label>
        <label>
          Retry limit <output>{maxRetries}</output>
          <input type="range" min="0" max="3" value={maxRetries} aria-label="Retry limit" onChange={(event) => setMaxRetries(Number(event.currentTarget.value))} />
        </label>
      </div>
      <Suspense fallback={<div className="il-flow-loading" role="status">Loading the interactive execution map…</div>}>
        <ArchitectureFlow kind="agents" activeNodeId={activeNode} onActiveNodeChange={setActiveNode} />
      </Suspense>
      <div className="il-agent-run-controls" role="group" aria-label="Agent simulator controls">
        <button type="button" onClick={() => setVisibleCount((count) => Math.min(events.length, count + 1))} disabled={visibleCount >= events.length}>
          <StepForward size={14} aria-hidden="true" /> Run next step
        </button>
        <button type="button" onClick={() => setPlaying((value) => !value)} disabled={visibleCount >= events.length}>
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {playing ? "Pause replay" : "Play replay"}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setVisibleCount(events.length); }}>
          Run all
        </button>
        <button type="button" onClick={() => { setPlaying(false); setVisibleCount(1); }}>
          <RotateCcw size={14} aria-hidden="true" /> Replay from start
        </button>
        <span role="status">{visibleCount} of {events.length} steps visible</span>
      </div>
      <ol className="il-agent-events" aria-label="Agent execution event log">
        {visibleEvents.map((event, index) => (
          <li className={`il-agent-event il-agent-event--${event.state}`} key={event.id}>
            <span className="il-agent-event__index">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <div className="il-agent-event__heading">
                <strong>{event.title}</strong>
                <span>{event.state}</span>
              </div>
              {event.tool && <p><b>Tool</b> <code>{event.tool}</code></p>}
              {event.input && <p><b>Input</b> <code>{event.input}</code></p>}
              {event.output && <p><b>Output</b> <code>{event.output}</code></p>}
              {event.validation && <p><b>Check</b> {event.validation}</p>}
            </div>
          </li>
        ))}
      </ol>
      <p className="il-limit-note">
        Every tool and result above is simulated from local constants. No external model, network service,
        credentials, files, or real-world system is accessed. {nextEvent?.state === "blocked" ? "The current run stopped at a declared boundary." : ""}
      </p>
    </div>
  );
}
