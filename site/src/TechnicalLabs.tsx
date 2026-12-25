import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowUpRight, Check, Database, Pause, Play, RotateCcw, ShieldCheck, StepBack, StepForward, Workflow } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  clampJointAngles,
  defaultJointLimits,
  forwardKinematics,
  interpolateJointTrajectory,
  inverseKinematics,
  type JointAngles,
  type Point3,
} from "./roboticsKinematics";
import {
  calculateSignalMetrics,
  calculateSpectrum,
  createEvaluationFixture,
  createValidationSplit,
  evaluateNearestCentroid,
  evaluationFeatureNames,
  filterSignal,
  generateSyntheticSignal,
  selectTrainingFeatures,
  type SignalSettings,
} from "./labLogic";
import { AgentSimulator } from "./AgentSimulator";
import { RAGWorkbench } from "./RAGWorkbench";
import "./TechnicalLabs.css";
import "./InteractiveLabs.css";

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

function SyntheticEvaluationWorkbench({
  splitMode,
  onSplitModeChange,
}: {
  splitMode: "subject" | "random";
  onSplitModeChange: (mode: "subject" | "random") => void;
}) {
  const samples = useMemo(() => createEvaluationFixture(), []);
  const split = useMemo(
    () => createValidationSplit(samples, splitMode === "subject" ? "subject-held-out" : "random-row"),
    [samples, splitMode],
  );
  const featureCount = 2;
  const selectedFeatures = useMemo(
    () => selectTrainingFeatures(split.train, featureCount),
    [split.train],
  );
  const comparisons = [1, 2, 3].map((count) => {
    const features = selectTrainingFeatures(split.train, count);
    return {
      label: `Nearest centroid · ${count} ${count === 1 ? "feature" : "features"}`,
      features,
      metrics: evaluateNearestCentroid(split.train, split.test, features),
    };
  });
  const primary = comparisons[featureCount - 1];
  const errorCount = primary.metrics.falsePositive + primary.metrics.falseNegative;
  const selectedFeatureNames = selectedFeatures.map((index) => evaluationFeatureNames[index]).join(", ");

  return (
    <section className="tl-evaluation-workbench" aria-labelledby="tl-evaluation-workbench-title">
      <header>
        <div>
          <span>SYNTHETIC FIXTURE / REPRODUCIBLE SPLIT</span>
          <h4 id="tl-evaluation-workbench-title">Evaluation workbench</h4>
        </div>
        <span className="tl-evaluation-workbench__badge">Computed locally</span>
      </header>
      <p className="tl-evaluation-workbench__intro">
        This small, deterministic teaching fixture runs a nearest-centroid classifier. Its values are not
        results from the EEG repository or real participant data.
      </p>
      <div className="tl-evaluation__switch" role="group" aria-label="Choose validation split">
        <button type="button" aria-pressed={splitMode === "subject"} onClick={() => onSplitModeChange("subject")}>
          Subject-held-out
        </button>
        <button type="button" aria-pressed={splitMode === "random"} onClick={() => onSplitModeChange("random")}>
          Random row split
        </button>
      </div>
      <p className="tl-evaluation-workbench__status" role="status" aria-live="polite">
        {splitMode === "subject"
          ? `${split.train.length} training rows, ${split.test.length} held-out rows, subject ${split.heldOutSubjects.join(", ")} excluded from training.`
          : `A random row split can mix one participant across train and test. ${split.train.length} training rows and ${split.test.length} test rows are recomputed from the synthetic fixture.`}
      </p>
      <div className="tl-evaluation-workbench__boundary" aria-label="Feature selection and leakage boundary">
        <div><span>TRAINING PARTITION</span><strong>{split.train.length} rows</strong><small>Feature selection fit only here</small></div>
        <span aria-hidden="true">→</span>
        <div><span>HELD-OUT PARTITION</span><strong>{split.test.length} rows</strong><small>Never used for feature selection</small></div>
        <p>Selected features: {selectedFeatureNames}</p>
      </div>
      <div className="tl-evaluation-workbench__metrics">
        {[
          ["Accuracy", primary.metrics.accuracy],
          ["Precision", primary.metrics.precision],
          ["Recall", primary.metrics.recall],
          ["F1", primary.metrics.f1],
          ["ROC AUC", primary.metrics.rocAuc],
        ].map(([label, value]) => (
          <div key={label as string}><span>{label}</span><strong>{Number(value).toFixed(3)}</strong></div>
        ))}
      </div>
      <div className="tl-evaluation-workbench__detail">
        <div>
          <strong>Confusion matrix · primary run</strong>
          <table>
            <caption className="sr-only">Confusion matrix for the synthetic nearest-centroid classifier</caption>
            <thead><tr><th scope="col">Actual / predicted</th><th scope="col">Negative</th><th scope="col">Positive</th></tr></thead>
            <tbody>
              <tr><th scope="row">Negative</th><td>{primary.metrics.trueNegative}</td><td>{primary.metrics.falsePositive}</td></tr>
              <tr><th scope="row">Positive</th><td>{primary.metrics.falseNegative}</td><td>{primary.metrics.truePositive}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <strong>Feature-count comparison</strong>
          <ul>
            {comparisons.map((comparison) => (
              <li key={comparison.label}>
                <span>{comparison.label}</span>
                <span>{comparison.metrics.accuracy.toFixed(3)} acc · {comparison.metrics.rocAuc.toFixed(3)} AUC</span>
              </li>
            ))}
          </ul>
          <p>{errorCount} false-positive/false-negative rows in the primary run.</p>
        </div>
      </div>
      <p className="tl-evaluation-workbench__limit">
        Split and feature-selection boundaries are shown separately. The historical notebook comparison below is
        retained with its source-audited leakage caveat; these synthetic values do not replace it.
      </p>
    </section>
  );
}

function SignalExplorer() {
  const [settings, setSettings] = useState<SignalSettings>({
    channel: "CZ",
    band: "Alpha",
    amplitude: 1,
    frequency: bandFrequencies.Alpha,
    noise: 0,
    sampleRate: 256,
    durationSeconds: 2,
  });
  const [filterMode, setFilterMode] = useState<"none" | "low-pass" | "high-pass">("none");
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [cursor, setCursor] = useState(0);
  const reduced = Boolean(useReducedMotion());
  const samples = useMemo(() => generateSyntheticSignal(settings), [settings]);
  const filteredSamples = useMemo(() => filterSignal(samples, filterMode), [filterMode, samples]);
  const bandRange: Record<string, [number, number]> = {
    Delta: [0.5, 4],
    Theta: [4, 8],
    Alpha: [8, 13],
    Beta: [13, 30],
    "Low gamma": [30, 45],
  };
  const beforeMetrics = useMemo(
    () => calculateSignalMetrics(samples, settings.sampleRate, bandRange[settings.band] ?? [8, 13]),
    [samples, settings.band, settings.sampleRate],
  );
  const afterMetrics = useMemo(
    () => calculateSignalMetrics(filteredSamples, settings.sampleRate, bandRange[settings.band] ?? [8, 13]),
    [filteredSamples, settings.band, settings.sampleRate],
  );
  const spectrum = useMemo(
    () => calculateSpectrum(filteredSamples, settings.sampleRate).filter((bin) => bin.frequency <= 48),
    [filteredSamples, settings.sampleRate],
  );
  const waveformPoints = filteredSamples
    .filter((_, index) => index % Math.max(1, Math.ceil(filteredSamples.length / 440)) === 0)
    .map((sample, index, visible) =>
      `${18 + (index / Math.max(1, visible.length - 1)) * 724},${82 - sample * 27}`,
    )
    .join(" ");
  const maxPower = Math.max(...spectrum.map((bin) => bin.power), Number.EPSILON);
  const cursorTime = (cursor / 100) * settings.durationSeconds;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      setCursor((value) => value >= 100 ? 0 : Math.min(100, value + 1.8 * speed));
    }, 55);
    return () => window.clearInterval(timer);
  }, [playing, speed]);

  return (
    <div className="tl-signal">
      <div className="tl-signal__controls">
        <label>
          Channel
          <select value={settings.channel} onChange={(event) => {
            const channel = event.currentTarget.value as SignalSettings["channel"];
            setSettings((current) => ({ ...current, channel }));
          }}>
            <option value="C3">C3</option>
            <option value="CZ">CZ</option>
            <option value="C4">C4</option>
          </select>
        </label>
        <label>
          Frequency band
          <select value={settings.band} onChange={(event) => {
            const band = event.currentTarget.value;
            setSettings((current) => ({
              ...current,
              band,
              frequency: bandFrequencies[band],
            }));
          }}>
            {Object.keys(bandFrequencies).map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <label>
          Sample rate
          <select value={settings.sampleRate} onChange={(event) => {
            const sampleRate = Number(event.currentTarget.value);
            setSettings((current) => ({ ...current, sampleRate }));
          }}>
            {[128, 256, 512].map((rate) => <option key={rate} value={rate}>{rate} Hz</option>)}
          </select>
        </label>
        <label>
          Window length
          <select value={settings.durationSeconds} onChange={(event) => {
            const durationSeconds = Number(event.currentTarget.value) as SignalSettings["durationSeconds"];
            setSettings((current) => ({ ...current, durationSeconds }));
          }}>
            {[1, 2, 4].map((seconds) => <option key={seconds} value={seconds}>{seconds} s</option>)}
          </select>
        </label>
        <label>
          Filter
          <select value={filterMode} onChange={(event) => setFilterMode(event.currentTarget.value as typeof filterMode)}>
            <option value="none">No filter</option>
            <option value="low-pass">Moving-average low-pass</option>
            <option value="high-pass">Moving-average high-pass</option>
          </select>
        </label>
      </div>
      <div className="tl-signal__ranges">
        <label>Amplitude <output>{settings.amplitude.toFixed(1)}</output><input aria-label="Signal amplitude" type="range" min="0.3" max="2" step="0.1" value={settings.amplitude} onChange={(event) => {
          const amplitude = Number(event.currentTarget.value);
          setSettings((current) => ({ ...current, amplitude }));
        }} /></label>
        <label>Frequency <output>{settings.frequency} Hz</output><input aria-label="Signal frequency" type="range" min="1" max="45" step="1" value={settings.frequency} onChange={(event) => {
          const frequency = Number(event.currentTarget.value);
          setSettings((current) => ({ ...current, frequency }));
        }} /></label>
        <label>Noise <output>{settings.noise.toFixed(2)}</output><input aria-label="Signal noise level" type="range" min="0" max="0.5" step="0.05" value={settings.noise} onChange={(event) => {
          const noise = Number(event.currentTarget.value);
          setSettings((current) => ({ ...current, noise }));
        }} /></label>
        <label>Playback speed <select value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option></select></label>
      </div>
      <div className="tl-signal__playback" role="group" aria-label="Synthetic signal playback controls">
        <button type="button" onClick={() => { if (reduced) setCursor(0); setPlaying((value) => !value); }}>
          {playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {playing ? "Pause signal" : "Play signal"}
        </button>
        <button type="button" onClick={() => { setPlaying(false); setCursor(0); }}><RotateCcw size={14} aria-hidden="true" /> Reset window</button>
        <span>Cursor · {cursorTime.toFixed(2)} s</span>
      </div>
      <label className="tl-signal__seek">
        <span>Inspect time window</span>
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={cursor}
          aria-label="Position in synthetic signal time window"
          aria-valuetext={`${cursorTime.toFixed(2)} seconds of ${settings.durationSeconds} seconds`}
          onChange={(event) => {
            setPlaying(false);
            setCursor(Number(event.currentTarget.value));
          }}
        />
        <output>{cursorTime.toFixed(2)} s / {settings.durationSeconds} s</output>
      </label>
      <svg
        className="tl-signal__plot"
        viewBox="0 0 760 164"
        role="img"
        aria-label={`Synthetic ${settings.band.toLowerCase()} frequency waveform for channel ${settings.channel}, generated for this demonstration`}
      >
        <path d="M18 38H742M18 82H742M18 126H742" className="tl-gridline" />
        <path d="M18 18V144M380 18V144M742 18V144" className="tl-gridline tl-gridline--vertical" />
        <polyline points={waveformPoints} className="tl-signal__trace" />
        <line x1={18 + cursor / 100 * 724} x2={18 + cursor / 100 * 724} y1="18" y2="144" className="tl-signal__cursor" />
        <text x="20" y="158" className="tl-axis-label">0 s</text>
        <text x="364" y="158" className="tl-axis-label">{(settings.durationSeconds / 2).toFixed(1)} s</text>
        <text x="721" y="158" className="tl-axis-label">{settings.durationSeconds} s</text>
      </svg>
      <div className="tl-signal__metrics" aria-live="polite">
        <div><span>RMS · synthetic samples</span><strong>{afterMetrics.rms.toFixed(3)}</strong></div>
        <div><span>Peak-to-peak · synthetic samples</span><strong>{afterMetrics.peakToPeak.toFixed(3)}</strong></div>
        <div><span>Variance</span><strong>{afterMetrics.variance.toFixed(3)}</strong></div>
        <div><span>Zero-crossing rate</span><strong>{afterMetrics.zeroCrossingRate.toFixed(3)}</strong></div>
        <div><span>Mean absolute value</span><strong>{afterMetrics.meanAbsoluteValue.toFixed(3)}</strong></div>
        <div><span>Spectral entropy</span><strong>{afterMetrics.spectralEntropy.toFixed(3)}</strong></div>
        <div><span>Dominant frequency</span><strong>{afterMetrics.dominantFrequency.toFixed(1)} Hz</strong></div>
        <div><span>{settings.band} band power</span><strong>{afterMetrics.bandPower.toFixed(4)}</strong></div>
      </div>
      <div className="tl-signal__comparison">
        <strong>Filter comparison · before and after</strong>
        <div><span>RMS</span><span>{beforeMetrics.rms.toFixed(3)}</span><span>{afterMetrics.rms.toFixed(3)}</span></div>
        <div><span>Peak-to-peak</span><span>{beforeMetrics.peakToPeak.toFixed(3)}</span><span>{afterMetrics.peakToPeak.toFixed(3)}</span></div>
        <div><span>Variance</span><span>{beforeMetrics.variance.toFixed(3)}</span><span>{afterMetrics.variance.toFixed(3)}</span></div>
        <div><span>ZCR</span><span>{beforeMetrics.zeroCrossingRate.toFixed(3)}</span><span>{afterMetrics.zeroCrossingRate.toFixed(3)}</span></div>
        <small>Raw <span>→</span> filtered</small>
      </div>
      <div className="tl-spectrum">
        <div className="tl-spectrum__head"><strong>Power spectrum</strong><span>FFT · {settings.sampleRate} Hz sampling</span></div>
        <svg viewBox="0 0 760 130" role="img" aria-label={`Power spectrum of the filtered synthetic ${settings.band.toLowerCase()} signal`}>
          <path d="M24 105H742M24 68H742M24 31H742" className="tl-gridline" />
          {spectrum.filter((_, index) => index % Math.max(1, Math.ceil(spectrum.length / 180)) === 0).map((bin, index, visible) => {
            const barWidth = 700 / visible.length;
            const height = (bin.power / maxPower) * 78;
            return <rect key={`${bin.frequency}-${index}`} x={28 + index * barWidth} y={105 - height} width={Math.max(1, barWidth - 1)} height={height} rx="1" className="tl-spectrum__bar"><title>{bin.frequency.toFixed(1)} Hz · power {bin.power.toFixed(5)}</title></rect>;
          })}
          <text x="26" y="123" className="tl-axis-label">0 Hz</text><text x="685" y="123" className="tl-axis-label">48 Hz</text>
        </svg>
      </div>
      <p className="tl-signal__formula">
        RMS = √(Σx²/N) · Variance = Σ(x−μ)²/N · Entropy uses normalized FFT-bin power
      </p>
      <p className="tl-signal__notice">
        Synthetic demonstration signal only. The values above are calculated from this generated trace, not from an EEG recording.
        No prediction or clinical result is rendered.
      </p>
    </div>
  );
}

function RoboticsScene({ disabled }: { disabled: boolean }) {
  const [angles, setAngles] = useState<JointAngles>({
    baseYaw: 24,
    shoulderAngle: 42,
    elbowAngle: -58,
  });
  const [target, setTarget] = useState<Point3>(() =>
    forwardKinematics(24, 42, -58).endEffector,
  );
  const [trajectory, setTrajectory] = useState<Point3[]>([]);
  const [posePlaying, setPosePlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [gripperOpen, setGripperOpen] = useState(true);
  const [focusedPart, setFocusedPart] = useState<"base" | "shoulder" | "wrist" | "gripper">("wrist");
  const [cameraPreset, setCameraPreset] = useState<"isometric" | "top" | "side">("isometric");
  const [resetCameraKey, setResetCameraKey] = useState(0);
  const [draggingTarget, setDraggingTarget] = useState(false);
  const targetPlaneRef = useRef<HTMLDivElement>(null);
  const animationPhase = useRef(0);
  const reduced = Boolean(useReducedMotion());
  const pose = useMemo(
    () => forwardKinematics(angles.baseYaw, angles.shoulderAngle, angles.elbowAngle),
    [angles],
  );
  const ik = useMemo(() => inverseKinematics(...target), [target]);
  const format = (value: number) => value.toFixed(2);
  const values: { label: string; key: keyof JointAngles }[] = [
    { label: "Base yaw", key: "baseYaw" },
    { label: "Shoulder", key: "shoulderAngle" },
    { label: "Elbow", key: "elbowAngle" },
  ];
  const applyAngles = (next: JointAngles) => {
    setPosePlaying(false);
    const bounded = clampJointAngles(next);
    const planned = interpolateJointTrajectory(angles, bounded, 12).map((step) =>
      forwardKinematics(step.baseYaw, step.shoulderAngle, step.elbowAngle).endEffector,
    );
    setTrajectory((current) => [...current, ...planned].slice(-80));
    setAngles(bounded);
    setTarget(forwardKinematics(bounded.baseYaw, bounded.shoulderAngle, bounded.elbowAngle).endEffector);
  };
  const setTargetFromPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = targetPlaneRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const xRatio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    const yRatio = Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height));
    setTarget([0.05 + xRatio * 1.75, 1.75 - yRatio * 2.05, 0]);
  };

  useEffect(() => {
    setTrajectory((current) => [...current, pose.endEffector].slice(-80));
  }, [pose]);

  useEffect(() => {
    if (!posePlaying || disabled || reduced) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      animationPhase.current += 0.06 * speed;
      const phase = animationPhase.current;
      setAngles(clampJointAngles({
        baseYaw: 24 + Math.sin(phase * 0.58) * 28,
        shoulderAngle: 42 + Math.sin(phase) * 22,
        elbowAngle: -58 + Math.cos(phase * 0.72) * 20,
      }));
    }, 48);
    return () => window.clearInterval(timer);
  }, [disabled, posePlaying, reduced, speed]);

  return (
    <div className="tl-robotics">
      <div
        className="tl-robotics__canvas"
        role="group"
        aria-label={`Interactive 3D arm model. Base yaw ${angles.baseYaw} degrees, shoulder ${angles.shoulderAngle} degrees, elbow ${angles.elbowAngle} degrees. Camera controls are separate from joint controls.`}
      >
        <Suspense fallback={<div className="tl-3d-loading" role="status">Loading 3D model…</div>}>
          <RoboticsScene3D
            baseYaw={angles.baseYaw}
            shoulderAngle={angles.shoulderAngle}
            elbowAngle={angles.elbowAngle}
            target={target}
            targetReachable={ik.reachable}
            trajectory={trajectory}
            gripperOpen={gripperOpen}
            cameraPreset={cameraPreset}
            resetCameraKey={resetCameraKey}
            focusedPart={focusedPart}
            reducedMotion={reduced}
          />
        </Suspense>
      </div>
      <div className="tl-robotics__camera" role="group" aria-label="Robot camera controls">
        <span>CAMERA · independent of joints</span>
        {(["isometric", "top", "side"] as const).map((preset) => (
          <button key={preset} type="button" aria-pressed={cameraPreset === preset} onClick={() => setCameraPreset(preset)}>
            {preset}
          </button>
        ))}
        <button type="button" onClick={() => setResetCameraKey((key) => key + 1)}>Reset camera</button>
      </div>
      <div className="tl-robotics__focus" role="group" aria-label="Focus a robot component in the 3D view">
        <span>FOCUS COMPONENT</span>
        {(["base", "shoulder", "wrist", "gripper"] as const).map((part) => (
          <button key={part} type="button" aria-pressed={focusedPart === part} onClick={() => setFocusedPart(part)}>{part}</button>
        ))}
      </div>
      <div className="tl-robotics__motion" role="group" aria-label="Robot pose playback">
        <button type="button" onClick={() => setPosePlaying((playing) => !playing)} disabled={disabled || reduced}>
          {posePlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {posePlaying ? "Pause pose" : "Play pose"}
        </button>
        <button type="button" disabled={disabled} onClick={() => applyAngles({ ...angles, shoulderAngle: angles.shoulderAngle + 4 })}>
          <StepForward size={14} aria-hidden="true" /> Step pose
        </button>
        <button type="button" disabled={disabled} onClick={() => applyAngles({ ...angles, shoulderAngle: angles.shoulderAngle - 4 })}>
          <StepBack size={14} aria-hidden="true" /> Step pose backward
        </button>
        <label>Speed <select value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option></select></label>
        <button type="button" aria-pressed={gripperOpen} onClick={() => setGripperOpen((open) => !open)}>
          {gripperOpen ? "Close gripper" : "Open gripper"}
        </button>
      </div>
      <div
        className="tl-robotics__target-plane"
        ref={targetPlaneRef}
        role="group"
        tabIndex={0}
        aria-label="Drag target in the side-view workspace. Arrow keys also move the target."
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDraggingTarget(true);
          setTargetFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (draggingTarget) setTargetFromPointer(event);
        }}
        onPointerUp={() => setDraggingTarget(false)}
        onPointerCancel={() => setDraggingTarget(false)}
        onKeyDown={(event) => {
          const deltas: Record<string, [number, number]> = {
            ArrowRight: [0.05, 0],
            ArrowLeft: [-0.05, 0],
            ArrowUp: [0, 0.05],
            ArrowDown: [0, -0.05],
          };
          const delta = deltas[event.key];
          if (!delta) return;
          event.preventDefault();
          setTarget(([x, y, z]) => [Math.max(0.05, Math.min(1.8, x + delta[0])), Math.max(-0.3, Math.min(1.75, y + delta[1])), z]);
        }}
      >
        <span>DRAG TARGET · SIDE VIEW</span>
        <div className="tl-target-plane__axis" />
        <i
          className={`tl-target-plane__marker${ik.reachable ? "" : " is-unreachable"}`}
          style={{
            left: `${((target[0] - 0.05) / 1.75) * 100}%`,
            top: `${((1.75 - target[1]) / 2.05) * 100}%`,
          }}
          aria-hidden="true"
        />
      </div>
      <div className="tl-robotics__target-controls">
        <label>Target X <output>{target[0].toFixed(2)}</output><input aria-label="Target X" type="range" min="0.05" max="1.8" step="0.01" value={target[0]} onChange={(event) => {
          const x = Number(event.currentTarget.value);
          setTarget(([, y, z]) => [x, y, z]);
        }} /></label>
        <label>Target Y <output>{target[1].toFixed(2)}</output><input aria-label="Target Y" type="range" min="-0.3" max="1.75" step="0.01" value={target[1]} onChange={(event) => {
          const y = Number(event.currentTarget.value);
          setTarget(([x, , z]) => [x, y, z]);
        }} /></label>
        <button type="button" disabled={disabled || !ik.reachable} onClick={() => ik.angles && applyAngles(ik.angles)}>Solve inverse kinematics</button>
        <span className={ik.reachable ? "is-reachable" : "is-unreachable"} role="status">
          {ik.reachable ? "Target reachable within joint limits" : ik.reason}
        </span>
      </div>
      <div className="tl-robotics__presets" role="group" aria-label="Robot pose presets">
        <span>POSE PRESETS</span>
        {[
          { label: "Home", angles: { baseYaw: 0, shoulderAngle: 30, elbowAngle: -45 } },
          { label: "Reach forward", angles: { baseYaw: 0, shoulderAngle: 8, elbowAngle: -20 } },
          { label: "Lift", angles: { baseYaw: 15, shoulderAngle: 78, elbowAngle: -75 } },
          { label: "Side reach", angles: { baseYaw: 55, shoulderAngle: 38, elbowAngle: -68 } },
        ].map((preset) => (
          <button key={preset.label} type="button" disabled={disabled} onClick={() => applyAngles(preset.angles)}>{preset.label}</button>
        ))}
      </div>
      <div className="tl-robotics__controls">
        {values.map((control) => (
          <label key={control.label}>
            <span>{control.label}<output>{angles[control.key]}°</output></span>
            <input
              type="range"
              min={defaultJointLimits[control.key].min}
              max={defaultJointLimits[control.key].max}
              value={angles[control.key]}
              disabled={disabled}
              onChange={(event) => {
                const next = { ...angles, [control.key]: Number(event.currentTarget.value) };
                setAngles(next);
                setTarget(forwardKinematics(next.baseYaw, next.shoulderAngle, next.elbowAngle).endEffector);
              }}
              aria-label={control.label}
            />
            <small>Limits {defaultJointLimits[control.key].min}° to {defaultJointLimits[control.key].max}°</small>
          </label>
        ))}
        <div className="tl-robotics__position" aria-live="polite">
          <span>End-effector position · illustrative units</span>
          <strong>x {format(pose.endEffector[0])} · y {format(pose.endEffector[1])} · z {format(pose.endEffector[2])}</strong>
        </div>
      </div>
      <p className="tl-robotics__note">
        Camera orbit, pan, zoom, presets, and reset change only the view. Joint controls change the calculated pose;
        the drawn end-effector trail is a short illustrative history, not a dynamics or hardware measurement.
      </p>
    </div>
  );
}

export default function TechnicalLabs() {
  const [activeLab, setActiveLab] = useState<LabId>("rag");
  const [activeStep, setActiveStep] = useState(0);
  const [splitMode, setSplitMode] = useState<"subject" | "random">("subject");
  const [roboticsStarted, setRoboticsStarted] = useState(true);
  const active = labs.find((lab) => lab.id === activeLab) ?? labs[0];
  const reduced = useReducedMotion();
  const currentStep = active.steps[Math.min(activeStep, active.steps.length - 1)];

  const selectLab = (id: LabId) => {
    setActiveLab(id);
    setActiveStep(0);
  };

  useEffect(() => {
    const selectRequestedLab = (event: Event) => {
      const id = (event as CustomEvent<LabId>).detail;
      if (labs.some((lab) => lab.id === id)) selectLab(id);
    };
    window.addEventListener("amdeep:select-lab", selectRequestedLab);
    return () => window.removeEventListener("amdeep:select-lab", selectRequestedLab);
  }, []);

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
        ) : activeLab === "rag" ? (
          <RAGWorkbench />
        ) : activeLab === "agents" ? (
          <AgentSimulator />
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
              </motion.div>
            </AnimatePresence>
          </div>
          {activeLab === "evaluation" && (
            <>
              <SyntheticEvaluationWorkbench splitMode={splitMode} onSplitModeChange={setSplitMode} />
              <EEGModelComparison />
            </>
          )}
          </>
        )}

        <p className="tl-boundary"><strong>Scope:</strong> {active.boundary}</p>
      </div>
    </section>
  );
}
