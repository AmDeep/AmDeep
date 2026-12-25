import { lazy, Suspense, useMemo, useState } from "react";
import { Activity, ArrowUpRight, Check, Database, ShieldCheck, Workflow } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { forwardKinematics } from "./roboticsKinematics";
import "./TechnicalLabs.css";

const RoboticsScene3D = lazy(() => import("./RoboticsScene3D"));

type LabId = "rag" | "agents" | "evaluation" | "eeg" | "robotics";

type FlowStep = {
  label: string;
  detail: string;
};

type Lab = {
  id: LabId;
  label: string;
  title: string;
  summary: string;
  source: { label: string; url: string };
  steps: FlowStep[];
  boundary: string;
};

const labs: Lab[] = [
  {
    id: "rag",
    label: "RAG systems",
    title: "Trace a retrieval path",
    summary:
      "A conceptual walkthrough of retrieval stages, linked to local experiments for hybrid search, reranking, GraphRAG, and faithfulness checks.",
    source: {
      label: "RAG Systems Labs",
      url: "https://github.com/AmDeep/RAGSystemLabs",
    },
    steps: [
      { label: "Question", detail: "Start from a user query and preserve its intent as the retrieval objective." },
      { label: "Transform", detail: "Prepare query variants when the source experiments call for broader recall." },
      { label: "Embed", detail: "Map the query and candidate passages into a shared vector space for semantic retrieval." },
      { label: "Retrieve", detail: "Compare vector, lexical, and hybrid retrieval against the same local fixtures." },
      { label: "Rerank", detail: "Reorder retrieved candidates before choosing which evidence can fit the context budget." },
      { label: "Select context", detail: "Keep source identity attached so a reader can inspect why each passage was included." },
      { label: "Draft answer", detail: "Generate a response from the selected passages while preserving their source references." },
      { label: "Evaluate", detail: "Use faithfulness and context precision/recall checks to review the answer against its evidence." },
    ],
    boundary:
      "This is an architecture walkthrough, not a live model call. The linked repository documents which experiments and local fixtures are runnable.",
  },
  {
    id: "agents",
    label: "Agent systems",
    title: "Inspect an agent execution boundary",
    summary:
      "Follow a request through authorization, a constrained tool contract, bounded retries, and independent completion checks.",
    source: {
      label: "Agent Systems Labs",
      url: "https://github.com/AmDeep/AIAgents",
    },
    steps: [
      { label: "Request", detail: "Parse the user's request into a typed task and explicit expected outcome." },
      { label: "Plan", detail: "Break the requested outcome into a bounded sequence of verifiable steps." },
      { label: "Authorize", detail: "Check permissions before accessing credentials or invoking a protected capability." },
      { label: "Select tool", detail: "Choose only a tool whose input contract supports the requested operation." },
      { label: "Invoke", detail: "Call the tool with validated arguments and a bounded retry budget." },
      { label: "Validate", detail: "Check the tool result against the expected output schema and task postconditions." },
      { label: "Recover", detail: "Use idempotency and recorded outcomes to make retries safe to inspect." },
      { label: "Respond", detail: "Report the verified outcome and retain any unresolved limitation." },
    ],
    boundary:
      "The flow summarizes documented labs; it does not execute a live agent or connect to credentials.",
  },
  {
    id: "evaluation",
    label: "Evaluation",
    title: "Make the validation split visible",
    summary:
      "Review a subject-held-out evaluation design alongside a source audit of preprocessing in the historical classifier notebook.",
    source: {
      label: "EEG-Analysis-Review",
      url: "https://github.com/AmDeep/EEG-Analysis-Review",
    },
    steps: [
      { label: "Subjects", detail: "The repository describes OpenNeuro ds005284 with 26 Biosemi subjects." },
      { label: "Hold out", detail: "The notebook reports Leave-One-Subject-Out (LOSO) classifier comparisons." },
      { label: "Audit selection", detail: "The notebook applies VarianceThreshold and SelectKBest ANOVA-F over all 781 epochs before LOSO, so the reported scores may be label-leaked." },
      { label: "Review outputs", detail: "The six classifier values are historical notebook output, not leakage-safe or validated performance." },
      { label: "Report limits", detail: "This exploratory analysis is not a clinically validated test and does not establish clinical value." },
    ],
    boundary:
      "The notebook's feature filtering and ANOVA-F selection precede LOSO across all 781 epochs. Its scores are potentially label-leaked historical output, not leakage-safe or validated performance.",
  },
  {
    id: "eeg",
    label: "EEG signal",
    title: "Explore a synthetic signal",
    summary:
      "Change the displayed channel and frequency component, then inspect simple features computed from the generated waveform.",
    source: {
      label: "EEG-Analysis-Review",
      url: "https://github.com/AmDeep/EEG-Analysis-Review",
    },
    steps: [
      { label: "Choose signal", detail: "The displayed trace is generated locally from deterministic sine components." },
      { label: "Extract features", detail: "RMS and peak-to-peak amplitude are calculated from the visible synthetic samples." },
      { label: "Compare methods", detail: "The project documents time, spectral, nonlinear, multiscale, and connectivity feature families." },
    ],
    boundary:
      "Synthetic signal only: no participant data, clinical result, model prediction, or hardware measurement is shown.",
  },
  {
    id: "robotics",
    label: "Robotics",
    title: "Adjust an interactive 3D arm",
    summary:
      "Move the base, shoulder, and elbow controls to update an illustrative 3D arm and its calculated end-effector coordinates.",
    source: {
      label: "Manipulation Safety Gateway",
      url: "https://github.com/AmDeep/manipulation-vllm-safety-gateway",
    },
    steps: [
      { label: "Intent", detail: "Represent a proposed target as structured data rather than an actuator command." },
      { label: "Constrain", detail: "Check joint limits and step bounds before allowing a plan to proceed." },
      { label: "Control", detail: "Keep final control deterministic and independent from the model's proposal." },
    ],
    boundary:
      "The scene uses illustrative link lengths and kinematics, not calibrated hardware dimensions. It is not connected to a physical robot or dynamics simulator.",
  },
];

const bandFrequencies: Record<string, number> = {
  Delta: 2.5,
  Theta: 6,
  Alpha: 10,
  Beta: 21,
  "Low gamma": 37,
};

const historicalEEGOutputs = [
  { model: "LDA", auc: "0.8497", accuracy: "0.7895" },
  { model: "SVM-RBF", auc: "0.8230", accuracy: "0.7489" },
  { model: "SVM-Linear", auc: "0.8319", accuracy: "0.7602" },
  { model: "Logistic-L2", auc: "0.8412", accuracy: "0.7776" },
  { model: "Random Forest", auc: "0.8363", accuracy: "0.7834" },
  { model: "Gradient Boost", auc: "0.8383", accuracy: "0.7883" },
];

function EEGModelComparison() {
  const [metric, setMetric] = useState<"auc" | "accuracy">("auc");
  const reducedMotion = useReducedMotion();
  const metricLabel = metric === "auc" ? "ROC AUC" : "Accuracy";
  const rankedOutputs = useMemo(
    () => [...historicalEEGOutputs].sort((left, right) => Number(right[metric]) - Number(left[metric])),
    [metric],
  );

  return (
    <section className="tl-model-comparison" aria-labelledby="tl-model-comparison-title">
      <header className="tl-model-comparison__head">
        <div>
          <span>NOTEBOOK OUTPUT / HISTORICAL</span>
          <h4 id="tl-model-comparison-title">Classifier comparison</h4>
        </div>
        <span className="tl-model-comparison__badge">Source-audited caveat</span>
      </header>
      <p className="tl-model-comparison__caption">
        Reported LOSO metrics from the public classification notebook. Values are reproduced as historical notebook output only.
      </p>
      <div className="tl-model-comparison__chart-head">
        <span>RANK THE RECORDED OUTPUT</span>
        <div role="group" aria-label="Choose historical comparison metric">
          <button
            type="button"
            aria-pressed={metric === "auc"}
            aria-label="Rank by ROC AUC"
            onClick={() => setMetric("auc")}
          >
            ROC AUC
          </button>
          <button
            type="button"
            aria-pressed={metric === "accuracy"}
            aria-label="Rank by accuracy"
            onClick={() => setMetric("accuracy")}
          >
            Accuracy
          </button>
        </div>
      </div>
      <ol
        className="tl-model-comparison__chart"
        aria-label={`Historical notebook outputs ranked by ${metricLabel}`}
      >
        {rankedOutputs.map((result) => {
          const score = Number(result[metric]);
          return (
            <li key={result.model}>
              <span>{result.model}</span>
              <span className="tl-model-comparison__bar" aria-hidden="true">
                <span
                  style={{
                    width: `${score * 100}%`,
                    transitionDuration: reducedMotion ? "0ms" : "420ms",
                  }}
                />
              </span>
              <strong>{score.toFixed(4)}</strong>
            </li>
          );
        })}
      </ol>
      <div className="tl-model-comparison__table-wrap">
        <table>
          <caption className="sr-only">
            Historical notebook outputs, potentially label-leaked and not leakage-safe or validated performance.
          </caption>
          <thead>
            <tr>
              <th scope="col">Classifier</th>
              <th scope="col">ROC AUC</th>
              <th scope="col">Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {historicalEEGOutputs.map((result) => (
              <tr key={result.model}>
                <th scope="row">{result.model}</th>
                <td>{result.auc}</td>
                <td>{result.accuracy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <aside className="tl-model-comparison__audit" aria-label="Source audit and interpretation">
        <strong>Preprocessing leakage risk</strong>
        <p>
          In the notebook, <code>VarianceThreshold</code> and <code>SelectKBest</code> with ANOVA-F
          are fit over all 781 epochs before the LOSO split. Because feature selection sees data
          from held-out epochs—and ANOVA-F also sees their labels—the displayed scores may be
          label-leaked. They are not leakage-safe or validated performance.
        </p>
      </aside>
      <div className="tl-model-comparison__sources">
        <a
          href="https://github.com/AmDeep/EEG-Analysis-Review/blob/main/Amar/04_classification_results.ipynb"
          target="_blank"
          rel="noreferrer"
        >
          Classification notebook <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <a
          href="https://github.com/AmDeep/EEG-Analysis-Review/blob/main/Amar/06_biomarker_loso_ablation.py"
          target="_blank"
          rel="noreferrer"
        >
          Separate LOSO ablation source <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      </div>
      <p className="tl-model-comparison__limit">
        Exploratory EEG research on ds005284 only. These outputs do not demonstrate clinical utility,
        diagnostic accuracy, or suitability for medical decisions. No participant data is displayed here.
      </p>
    </section>
  );
}

function syntheticSignal(channel: string, band: string) {
  const frequency = bandFrequencies[band] ?? bandFrequencies.Alpha;
  const channelScale = channel === "C3" ? 0.8 : channel === "C4" ? 1.15 : 1;
  return Array.from({ length: 512 }, (_, index) => {
    const time = index / 256;
    const carrier = Math.sin(2 * Math.PI * frequency * time);
    const envelope = 0.76 + 0.24 * Math.sin(2 * Math.PI * 0.5 * time);
    const harmonic = 0.18 * Math.sin(2 * Math.PI * (frequency * 1.7) * time + 0.4);
    return channelScale * envelope * (carrier + harmonic);
  });
}

function calculateSignalMetrics(samples: number[]) {
  const meanSquare = samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length;
  const minimum = Math.min(...samples);
  const maximum = Math.max(...samples);
  return {
    rms: Math.sqrt(meanSquare),
    peakToPeak: maximum - minimum,
  };
}

function SignalExplorer() {
  const [channel, setChannel] = useState("CZ");
  const [band, setBand] = useState("Alpha");
  const samples = useMemo(() => syntheticSignal(channel, band), [channel, band]);
  const metrics = useMemo(() => calculateSignalMetrics(samples), [samples]);
  const points = samples
    .filter((_, index) => index % 2 === 0)
    .map((sample, index) => `${18 + index * 1.45},${82 - sample * 26}`)
    .join(" ");

  return (
    <div className="tl-signal">
      <div className="tl-signal__controls">
        <label>
          Channel
          <select value={channel} onChange={(event) => setChannel(event.currentTarget.value)}>
            <option value="C3">C3</option>
            <option value="CZ">CZ</option>
            <option value="C4">C4</option>
          </select>
        </label>
        <label>
          Frequency component
          <select value={band} onChange={(event) => setBand(event.currentTarget.value)}>
            {Object.keys(bandFrequencies).map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
      </div>
      <svg
        className="tl-signal__plot"
        viewBox="0 0 760 164"
        role="img"
        aria-label={`Synthetic ${band.toLowerCase()} frequency waveform for channel ${channel}, generated for this demonstration`}
      >
        <path d="M18 38H742M18 82H742M18 126H742" className="tl-gridline" />
        <path d="M18 18V144M380 18V144M742 18V144" className="tl-gridline tl-gridline--vertical" />
        <polyline points={points} className="tl-signal__trace" />
        <text x="20" y="158" className="tl-axis-label">0 s</text>
        <text x="364" y="158" className="tl-axis-label">1 s</text>
        <text x="721" y="158" className="tl-axis-label">2 s</text>
      </svg>
      <div className="tl-signal__metrics" aria-live="polite">
        <div><span>RMS · synthetic samples</span><strong>{metrics.rms.toFixed(3)}</strong></div>
        <div><span>Peak-to-peak · synthetic samples</span><strong>{metrics.peakToPeak.toFixed(3)}</strong></div>
        <div><span>Samples · duration</span><strong>512 · 2 s</strong></div>
        <div><span>Sampling rate</span><strong>256 Hz</strong></div>
      </div>
      <p className="tl-signal__formula">
        RMS = √(Σx²/N) · Peak-to-peak = max(x) − min(x)
      </p>
      <p className="tl-signal__notice">
        Synthetic demonstration signal only. The values above are calculated from this generated trace, not from an EEG recording.
        No prediction or clinical result is rendered.
      </p>
    </div>
  );
}

function RoboticsScene({ disabled }: { disabled: boolean }) {
  const [base, setBase] = useState(24);
  const [shoulder, setShoulder] = useState(42);
  const [elbow, setElbow] = useState(-58);
  const pose = useMemo(() => forwardKinematics(base, shoulder, elbow), [base, shoulder, elbow]);
  const format = (value: number) => value.toFixed(2);
  const values = [
    { label: "Base yaw", value: base, min: -75, max: 75, setValue: setBase },
    { label: "Shoulder", value: shoulder, min: -15, max: 100, setValue: setShoulder },
    { label: "Elbow", value: elbow, min: -110, max: 15, setValue: setElbow },
  ];

  return (
    <div className="tl-robotics">
      <div
        className="tl-robotics__canvas"
        role="group"
        aria-label={`Interactive 3D arm model. Base yaw ${base} degrees, shoulder ${shoulder} degrees, elbow ${elbow} degrees.`}
      >
        <Suspense fallback={<div className="tl-3d-loading" role="status">Loading 3D model…</div>}>
          <RoboticsScene3D
            baseYaw={base}
            shoulderAngle={shoulder}
            elbowAngle={elbow}
          />
        </Suspense>
      </div>
      <div className="tl-robotics__controls">
        {values.map((control) => (
          <label key={control.label}>
            <span>{control.label}<output>{control.value}°</output></span>
            <input
              type="range"
              min={control.min}
              max={control.max}
              value={control.value}
              disabled={disabled}
              onChange={(event) => control.setValue(Number(event.currentTarget.value))}
              aria-label={control.label}
            />
          </label>
        ))}
        <div className="tl-robotics__position" aria-live="polite">
          <span>End-effector position · illustrative units</span>
          <strong>x {format(pose.endEffector[0])} · y {format(pose.endEffector[1])} · z {format(pose.endEffector[2])}</strong>
        </div>
      </div>
    </div>
  );
}

export default function TechnicalLabs() {
  const [activeLab, setActiveLab] = useState<LabId>("rag");
  const [activeStep, setActiveStep] = useState(0);
  const [splitMode, setSplitMode] = useState<"loso" | "random">("loso");
  const [roboticsStarted, setRoboticsStarted] = useState(true);
  const active = labs.find((lab) => lab.id === activeLab) ?? labs[0];
  const reduced = useReducedMotion();
  const currentStep = active.steps[Math.min(activeStep, active.steps.length - 1)];

  const selectLab = (id: LabId) => {
    setActiveLab(id);
    setActiveStep(0);
  };

  return (
    <section className="technical-labs section-wrap" id="labs" aria-labelledby="technical-labs-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">INTERACTIVE ENGINEERING WALKTHROUGHS</p>
          <h2 id="technical-labs-title">Explore the system, not just the headline.</h2>
        </div>
        <p className="section-aside">
          Small, local demonstrations make the documented choices visible. Each panel states what is simulated and what the source repository supports.
        </p>
      </div>

      <div className="tl-tabs" role="group" aria-label="Choose an engineering walkthrough">
        {labs.map((lab, index) => {
          const Icon = [Database, Workflow, Check, Activity, ShieldCheck][index] ?? Database;
          return (
            <button
              key={lab.id}
              type="button"
              className={`tl-tab${activeLab === lab.id ? " is-active" : ""}`}
              aria-pressed={activeLab === lab.id}
              onClick={() => selectLab(lab.id)}
            >
              <Icon size={15} aria-hidden="true" />
              {lab.label}
            </button>
          );
        })}
      </div>

      <div className="tl-panel" aria-label={`${active.label} walkthrough`}>
        <div className="tl-panel__intro">
          <div>
            <span className="tl-panel__index">SYSTEM WALKTHROUGH / {String(labs.findIndex((lab) => lab.id === activeLab) + 1).padStart(2, "0")}</span>
            <h3>{active.title}</h3>
            <p>{active.summary}</p>
          </div>
          <a href={active.source.url} target="_blank" rel="noreferrer">
            Source: {active.source.label} <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        </div>

        {activeLab === "eeg" ? (
          <SignalExplorer />
        ) : activeLab === "robotics" ? (
          <div className="tl-robotics-wrap">
            <button
              type="button"
              className="tl-scene-toggle"
              aria-pressed={roboticsStarted}
              onClick={() => setRoboticsStarted((started) => !started)}
            >
              {roboticsStarted ? "Pause pose updates" : "Resume pose updates"}
            </button>
            <RoboticsScene disabled={!roboticsStarted} />
            {!roboticsStarted && <p className="tl-paused" role="status">Pose controls are paused. Resume to adjust the arm joints.</p>}
          </div>
        ) : (
          <>
          <div className="tl-flow">
            <div className="tl-flow__steps" role="group" aria-label={`${active.label} stages`}>
              {active.steps.map((step, index) => (
                <button
                  key={step.label}
                  type="button"
                  className={`tl-flow__step${index === activeStep ? " is-active" : ""}`}
                  aria-pressed={index === activeStep}
                  onClick={() => setActiveStep(index)}
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {step.label}
                </button>
              ))}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={`${activeLab}-${activeStep}`}
                className="tl-flow__detail"
                initial={reduced ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: -5 }}
                transition={{ duration: reduced ? 0 : 0.18 }}
                aria-live="polite"
              >
                <span>STAGE {String(activeStep + 1).padStart(2, "0")} / {String(active.steps.length).padStart(2, "0")}</span>
                <h4>{currentStep.label}</h4>
                <p>{currentStep.detail}</p>
                {activeLab === "evaluation" && (
                  <div className="tl-evaluation">
                    <div className="tl-evaluation__switch" role="group" aria-label="Choose validation split">
                      <button type="button" aria-pressed={splitMode === "loso"} onClick={() => setSplitMode("loso")}>
                        Subject-held-out LOSO
                      </button>
                      <button type="button" aria-pressed={splitMode === "random"} onClick={() => setSplitMode("random")}>
                        Random row split
                      </button>
                    </div>
                    <p role="status">
                      {splitMode === "loso"
                        ? "LOSO holds out a participant per fold. The notebook's preprocessing still needs to be audited separately from the split design."
                        : "Illustrative contrast only: a random row split can mix one participant across train and test. This toggle does not run a new evaluation."}
                    </p>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          {activeLab === "evaluation" && <EEGModelComparison />}
          </>
        )}

        <p className="tl-boundary"><strong>Scope:</strong> {active.boundary}</p>
      </div>
    </section>
  );
}
