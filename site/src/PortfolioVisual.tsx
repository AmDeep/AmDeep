import { Component, lazy, Suspense, useEffect, useState } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { Activity, Bot, Database, Waypoints, Workflow } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import "./PortfolioVisual.css";

type Stage = { id: string; label: string; description: string; category: string };
type Props = {
  stages: Stage[];
  activeStage: Stage;
  selectedCategory: string;
  categories: string[];
  motionPaused: boolean;
  onSelectStage: (stage: Stage) => void;
  onSelectCategory: (category: string) => void;
  onToggleMotion: () => void;
  onShowWork: () => void;
};
const Portfolio3DScene = lazy(() => import("./Portfolio3DScene"));

const domainIcons: Record<string, LucideIcon> = {
  "Agent systems": Bot,
  Retrieval: Database,
  Inference: Workflow,
  Robotics: Waypoints,
  "Edge vision": Activity,
  "Edge sensing": Activity,
};

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

class SceneBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onFailure();
  }

  render() {
    return this.state.failed ? <div className="portfolio-visual__fallback">3D rendering is unavailable. The portfolio controls remain usable below.</div> : this.props.children;
  }
}

export default function PortfolioVisual(props: Props) {
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [sceneFailed, setSceneFailed] = useState(false);
  const reduced = Boolean(useReducedMotion());
  const canRenderScene = webgl === true && !sceneFailed;

  useEffect(() => {
    setWebgl(hasWebGL());
  }, []);

  return (
    <motion.div className="portfolio-visual" data-testid="portfolio-visual" initial={reduced ? false : { opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}>
      <div className={`portfolio-visual__canvas${webgl !== null && !canRenderScene ? " is-fallback" : ""}`} role="group" aria-label="Interactive 3D map of engineering domains. Use the domain buttons to filter selected work.">
        {webgl === null ? (
          <div className="portfolio-visual__skeleton" aria-label="Loading interactive portfolio map" />
        ) : canRenderScene ? (
          <SceneBoundary onFailure={() => setSceneFailed(true)}>
            <Suspense fallback={<div className="portfolio-visual__skeleton" />}>
              <Portfolio3DScene categories={props.categories} selectedCategory={props.selectedCategory} onSelectCategory={props.onSelectCategory} reduced={reduced} paused={props.motionPaused} />
            </Suspense>
          </SceneBoundary>
        ) : sceneFailed ? (
          <div className="portfolio-visual__fallback" role="status">3D rendering is unavailable. Use the domain and stage controls below to explore the same work.</div>
        ) : (
          <div className="portfolio-visual__fallback" role="status">WebGL is off in this browser. Choose a domain below to explore the same work without 3D.</div>
        )}
        <div className="portfolio-visual__stamp" aria-hidden="true">PORTFOLIO SYSTEM MAP <span>INTERACTIVE / SOURCE-LINKED</span></div>
        {canRenderScene && <div className="portfolio-visual__core-label" aria-hidden="true"><span>AM</span><small>ENGINEERING<br />EVIDENCE</small></div>}
      </div>

      <div className="portfolio-visual__domains" role="group" aria-label="Filter selected work by engineering domain">
        {props.categories.map((category) => {
          const Icon = domainIcons[category] ?? Workflow;
          return (
            <button key={category} type="button" aria-pressed={props.selectedCategory === category} onClick={() => props.onSelectCategory(category)} data-testid={`visual-category-${category.toLowerCase().replaceAll(" ", "-")}`}>
              <Icon aria-hidden="true" size={13} /> {category}
            </button>
          );
        })}
      </div>

      <div className="portfolio-visual__story">
        <div
          className="portfolio-visual__stages"
          role="group"
          aria-label="Use arrow keys to move through context, proposal, validation, and bounded action"
          onKeyDown={(event) => {
            const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
            if (!delta) return;
            const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
            const index = buttons.indexOf(event.target as HTMLButtonElement);
            if (index < 0) return;
            event.preventDefault();
            const nextIndex = (index + delta + buttons.length) % buttons.length;
            buttons[nextIndex]?.focus();
            props.onSelectStage(props.stages[nextIndex]);
          }}
        >
          {props.stages.map((stage, index) => (
            <button key={stage.id} type="button" aria-pressed={props.activeStage.id === stage.id} onClick={() => props.onSelectStage(stage)}>
              <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>{stage.label}
            </button>
          ))}
        </div>
        <div className="portfolio-visual__readout">
          <div role="group" aria-label={`Selected pipeline stage: ${props.activeStage.label}, ${props.stages.findIndex((stage) => stage.id === props.activeStage.id) + 1} of ${props.stages.length}`}>
            <span>ACTIVE TRACE</span><strong>{props.activeStage.category}</strong>
          </div>
          <p aria-live="polite">{props.activeStage.description}</p>
          <button type="button" onClick={props.onShowWork}>Explore {props.activeStage.category} work <span aria-hidden="true">↗</span></button>
        </div>
      </div>
      <button className="portfolio-visual__motion" type="button" aria-label={props.motionPaused ? "Play motion" : "Pause motion"} aria-pressed={props.motionPaused} onClick={props.onToggleMotion}>{props.motionPaused ? "Play motion" : "Pause motion"}</button>
    </motion.div>
  );
}
