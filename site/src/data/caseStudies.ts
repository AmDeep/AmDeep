export interface CaseStudyLink {
  label: string;
  href: string;
}

export interface ReproductionGuide {
  shell: string;
  command: string;
  note: string;
}

export interface CaseStudy {
  challenge: string;
  design: string[];
  decisions: string[];
  evidence: string[];
  signals: string[];
  technologies: string[];
  boundary: string;
  links: CaseStudyLink[];
  reproduction: ReproductionGuide;
}

/**
 * Case-study copy is limited to claims supported by each public repository's
 * README and linked artifacts. These are implementation details, not claims
 * of customer adoption, production deployment, or business impact.
 */
export const caseStudies: Record<string, CaseStudy> = {
  "agent-systems": {
    challenge:
      "Make reliability controls visible as small, runnable engineering patterns rather than relying on a broad claim about agent quality.",
    design: [
      "Twelve independently packaged Python labs, each with package metadata, a namespaced module, a command, tests, architecture-diagram source, and captured demo evidence.",
      "Examples cover strict tool parsing, authorization before credential access, bounded retry budgets, idempotency, and independent completion checks.",
    ],
    decisions: [
      "Keep labs independently inspectable so one pattern can be tested without launching the full portfolio.",
      "Inject model and service dependencies so the core workflow runs against local fixtures.",
    ],
    evidence: [
      "The authorization example denies access before credential use.",
      "The idempotency lab records results for replay, while the completion gate checks postconditions independently.",
    ],
    signals: ["Automated tests", "Replay", "Safety gate"],
    technologies: ["Python", "Package-per-lab design", "pytest", "Idempotency"],
    boundary:
      "The README describes a lab suite and its artifacts; it does not claim production deployment, customer usage, or measured business impact.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/AIAgents/blob/main/README.md",
      },
      {
        label: "Authorization boundary",
        href: "https://github.com/AmDeep/AIAgents/blob/main/examples/permissions/README.md",
      },
      {
        label: "Idempotency ledger",
        href: "https://github.com/AmDeep/AIAgents/blob/main/examples/idempotency/README.md",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: "python -m pip install -e \".[test]\"\npython -m pytest",
      note: "The README requires Python 3.11+. These are repository-root test steps; the README also documents individual lab demos.",
    },
  },
  "retrieval-labs": {
    challenge:
      "Compare the engineering choices that shape retrieval-augmented systems without requiring hosted model services to run the checked-in examples.",
    design: [
      "Fifteen focused projects are independently packaged, tested, and documented with their contracts and limitations.",
      "Model and hosted-service dependencies are injected; checked-in fixtures run locally.",
    ],
    decisions: [
      "Compare retrieval stages against repeatable local inputs instead of tying the demonstrations to one hosted provider.",
      "Keep reranking and evaluation visible as separate stages so retrieval and answer grounding can be inspected independently.",
    ],
    evidence: [
      "The project map includes hybrid search, reranking, GraphRAG, faithfulness checks, and explicit context precision/recall evaluation.",
      "The README documents local test and verifier commands.",
    ],
    signals: ["Automated tests", "Evaluation"],
    technologies: ["Python", "Hybrid search", "Reranking", "GraphRAG", "Evaluation fixtures"],
    boundary:
      "The repository demonstrates runnable experiments and evaluation fixtures; it does not claim production retrieval quality, hosted-service performance, or customer outcomes.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/RAGSystemLabs/blob/main/README.md",
      },
      {
        label: "Hybrid search",
        href: "https://github.com/AmDeep/RAGSystemLabs/blob/main/projects/hybrid_search/README.md",
      },
      {
        label: "Faithfulness checks",
        href: "https://github.com/AmDeep/RAGSystemLabs/blob/main/projects/faithfulness/README.md",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: "python -m pip install -e \".[test]\"\npython -m pytest -q\npython scripts\\verify_projects.py",
      note: "The README requires Python 3.11+. Fixtures run locally; hosted model/service quality is not implied.",
    },
  },
  "inference-portfolio": {
    challenge:
      "Compare inference and serving tradeoffs while making clear which results are measured, calculated, simulated, or not run on the available host.",
    design: [
      "Twelve independent project stages cover capacity arithmetic, event traces, quantization evaluation, cache replay, batching simulation, routing, latency/cost analysis, and serving patterns.",
      "The README labels evidence status by stage instead of presenting every experiment as a benchmark.",
    ],
    decisions: [
      "Present serving patterns as separate experiments so configuration changes remain attributable.",
      "Keep measurements beside their environment and limitations rather than reporting benchmark values without context.",
    ],
    evidence: [
      "The stage map distinguishes CPU timing, analytical models, synthetic traces, fixture-only evaluation, and live-engine work.",
      "A shared regression suite and portfolio audit script are documented.",
    ],
    signals: ["Automated tests", "Evaluation", "Benchmarks"],
    technologies: ["Python", "Quantization", "Batching", "Cache replay", "Serving patterns"],
    boundary:
      "The README states that no GPU engine run was performed on the development host and that some GPU measurements remain unrun. No production benchmark is implied.",
    links: [
      {
        label: "Repository README and evidence map",
        href: "https://github.com/AmDeep/inference-serving-portfolio/blob/main/README.md",
      },
      {
        label: "Regression tests",
        href: "https://github.com/AmDeep/inference-serving-portfolio/tree/main/tests",
      },
      {
        label: "Serving engines stage",
        href: "https://github.com/AmDeep/inference-serving-portfolio/tree/main/03-serving-engines",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: "python scripts\\run_all_tests.py\npython scripts\\portfolio_audit.py",
      note: "The README requires Python 3.10+ and says the experiments use the standard library. Checks do not imply a GPU-engine run.",
    },
  },
  "interactive-portfolio": {
    challenge:
      "Make a broad engineering profile easy to evaluate through searchable evidence, direct source links, clear project maturity, and readable project pages.",
    design: [
      "A React and TypeScript portfolio combines category, maturity, and documented-tool filters with project comparison and source-linked case studies.",
      "The build server-renders the home page and emits a separate static page for each curated project with canonical/social metadata and structured data.",
      "Public GitHub metadata refreshes the README and project snapshot; the project viewer and technical walkthroughs remain usable without a server-side API.",
    ],
    decisions: [
      "Keep source-backed project descriptions, evidence, reproduction steps, and limits in the page rather than hiding them inside canvas content.",
      "Load the Three.js robotics scene only when a visitor opens that walkthrough and limit the renderer to a low device-pixel ratio.",
      "Generate repository metrics from public API data and fail closed on missing or invalid responses instead of publishing invented zero values.",
    ],
    evidence: [
      "The repository documents 25 Python tests, 33 dashboard tests, a production build, and static metadata/sitemap checks.",
      "GitHub Actions runs profile validation and builds and publishes the portfolio on profile changes.",
      "The site contains project pages, a generated sitemap, `robots.txt`, an experimental `llms.txt`, and the approved public résumé.",
    ],
    signals: ["Automated tests", "Static generation", "GitHub Actions", "Accessibility"],
    technologies: ["React", "TypeScript", "Vite", "Three.js", "Recharts", "Motion", "Vitest", "GitHub Actions"],
    boundary:
      "The site is a published static portfolio. Repository counts describe public GitHub metadata; the EEG and robotics walkthroughs remain synthetic or illustrative and are not clinical, hardware, or business-impact results.",
    links: [
      {
        label: "Portfolio README",
        href: "https://github.com/AmDeep/AmDeep/blob/main/README.md",
      },
      {
        label: "Live portfolio",
        href: "https://amdeep.github.io/AmDeep/",
      },
      {
        label: "Profile refresh and Pages workflow",
        href: "https://github.com/AmDeep/AmDeep/blob/main/.github/workflows/refresh-profile.yml",
      },
      {
        label: "Static project-page generator",
        href: "https://github.com/AmDeep/AmDeep/blob/main/site/scripts/prerender.mjs",
      },
    ],
    reproduction: {
      shell: "Bash",
      command: "cd site\nnpm ci\nnpm test\nnpm run build\nnpm run check:site",
      note: "Requires Node.js 24. The build generates static portfolio routes and metadata; it does not execute a live model or connect to physical hardware.",
    },
  },
  "ros2-navigation": {
    challenge:
      "Translate a natural-language mission into a waypoint without letting a language model issue motor commands.",
    design: [
      "A vLLM adapter can produce a structured waypoint; a deterministic local controller converts it to bounded Twist-compatible output.",
      "The model adapter stays outside the control loop, with replay checks and an obstacle-stop boundary documented in the repository.",
    ],
    decisions: [
      "Separate language interpretation from the deterministic controller; the controller consumes structured waypoints, not free-form text.",
      "Bound output commands and validate them in replay before connecting a live robot.",
    ],
    evidence: [
      "The repository publishes an architecture diagram and replay-output artifact.",
      "The README documents replay and ROS 2 execution paths separately.",
    ],
    signals: ["Replay", "Safety gate"],
    technologies: ["ROS 2", "vLLM adapter", "Structured waypoints", "Twist-compatible control"],
    boundary:
      "The fixture is replay input, not a physical-robot result. The README explicitly keeps model interpretation out of the motor-command path.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/ros2-vllm-navigation-bridge/blob/main/README.md",
      },
      {
        label: "Architecture diagram",
        href: "https://github.com/AmDeep/ros2-vllm-navigation-bridge/blob/main/docs/architecture.svg",
      },
      {
        label: "Replay output",
        href: "https://github.com/AmDeep/ros2-vllm-navigation-bridge/blob/main/docs/replay-output.svg",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: '$env:PYTHONPATH = "src"\npython -m navigation_bridge.cli data\\odom.jsonl --goal-x 2.0 --goal-y 1.0',
      note: "Replays the checked-in odometry fixture and prints JSON Lines; it is not a physical-robot result.",
    },
  },
  "manipulation-gateway": {
    challenge:
      "Allow a model to express robot-arm intent without trusting it to define actuator limits or execute a motion by itself.",
    design: [
      "The gateway validates request schemas, configured joint limits, maximum joint-space steps, and an explicit execute flag.",
      "The default CLI is dry-run and returns a JSON decision; invalid or unavailable planning produces an explicit rejection state.",
    ],
    decisions: [
      "Treat proposed targets as untrusted input and validate joint and step bounds before planning.",
      "Keep actuator limits deterministic and outside the proposal-generation path.",
    ],
    evidence: [
      "The README describes a deterministic validation path before any actuator adapter.",
      "Architecture and replay-output artifacts are linked from the repository.",
    ],
    signals: ["Replay", "Safety gate"],
    technologies: ["Python", "vLLM adapter", "Joint-space limits", "Dry-run planning"],
    boundary:
      "The repository does not claim a production robot adapter or hardware emergency-stop integration; the README identifies those as separate deployment work.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/manipulation-vllm-safety-gateway/blob/main/README.md",
      },
      {
        label: "Architecture diagram",
        href: "https://github.com/AmDeep/manipulation-vllm-safety-gateway/blob/main/docs/architecture.svg",
      },
      {
        label: "Replay output",
        href: "https://github.com/AmDeep/manipulation-vllm-safety-gateway/blob/main/docs/replay-output.svg",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: '$env:PYTHONPATH = "src"\npython -m arm_gateway.cli data\\arm_request.json',
      note: "The documented CLI is dry-run. Without a configured inference service it returns planner_unavailable rather than inventing a plan.",
    },
  },
  "edge-vision": {
    challenge:
      "Keep capture metadata, robot state, and safety checks explicit at the edge while treating model interpretation as an optional semantic layer.",
    design: [
      "The pipeline moves from frame metadata to a typed task request, optional vLLM JSON plan, safety gate, and inspection result.",
      "Offline replay is documented separately from live camera and inference integrations.",
    ],
    decisions: [
      "Preserve capture metadata and robot state through the inspection path so outputs remain reviewable.",
      "Make semantic interpretation optional so offline replay checks the pipeline without a live model.",
    ],
    evidence: [
      "The README links architecture and offline replay artifacts.",
      "It documents a strict JSON response shape and explicitly states which data must come from real inputs.",
    ],
    signals: ["Replay", "Safety gate", "Edge runtime"],
    technologies: ["Python", "vLLM adapter", "Typed task requests", "Offline replay"],
    boundary:
      "The checked-in frame is a replay fixture, not a live camera measurement. The README does not claim GPU execution on the development machine.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/edge-vision-vllm-inspector/blob/main/README.md",
      },
      {
        label: "Architecture diagram",
        href: "https://github.com/AmDeep/edge-vision-vllm-inspector/blob/main/docs/architecture.svg",
      },
      {
        label: "Offline replay output",
        href: "https://github.com/AmDeep/edge-vision-vllm-inspector/blob/main/docs/replay-output.svg",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: "python -m inspector.cli data/frame.json --offline",
      note: "Uses the checked-in frame fixture. Offline mode does not represent live camera or model inference.",
    },
  },
  "fleet-telemetry": {
    challenge:
      "Make fleet-health signals inspectable from structured telemetry while preventing an optional language-model copilot from inventing missing status.",
    design: [
      "The monitor validates timestamp, battery, position, fault, and optional temperature fields, then derives freshness, battery, and error health.",
      "A vLLM prompt is built from computed facts; replay, MQTT adapter, and Prometheus export are distinct paths.",
    ],
    decisions: [
      "Compute fleet-health facts from validated telemetry before constructing optional copilot context.",
      "Keep replay, MQTT ingestion, and Prometheus export as distinct paths with different live-system requirements.",
    ],
    evidence: [
      "The repository documents a replay CLI, architecture diagram, and replay-output artifact.",
      "It includes Jetson tegrastats parsing and Prometheus-format metric export.",
    ],
    signals: ["Replay", "Observability", "Grounded copilot"],
    technologies: ["Python", "MQTT adapter", "Prometheus metrics", "Jetson telemetry", "vLLM"],
    boundary:
      "The checked-in fixture is replay data, not a live fleet. Production MQTT requires TLS, authentication, topic authorization, QoS/session policy, and an explicit clock strategy.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/fleet-telemetry-vllm-ops/blob/main/README.md",
      },
      {
        label: "Architecture diagram",
        href: "https://github.com/AmDeep/fleet-telemetry-vllm-ops/blob/main/docs/architecture.svg",
      },
      {
        label: "Replay output",
        href: "https://github.com/AmDeep/fleet-telemetry-vllm-ops/blob/main/docs/replay-output.svg",
      },
      {
        label: "Prometheus exporter",
        href: "https://github.com/AmDeep/fleet-telemetry-vllm-ops/tree/main/src/fleet_ops",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: '$env:PYTHONPATH = "src"\npython -m fleet_ops.cli data\\telemetry.jsonl --now 1700000060',
      note: "Replays the checked-in telemetry dataset; this does not connect to a live MQTT broker or fleet.",
    },
  },
  "edge-imu": {
    challenge:
      "Score unusual motion from a documented inertial-data contract without presenting replay fixtures as physical-device measurements.",
    design: [
      "The pipeline reads timestamped acceleration and angular-velocity samples, computes window features, and emits evidence with deterministic scores.",
      "Runtime capability detection separates the CPU fallback from optional CuPy or ONNX Runtime deployment paths.",
    ],
    decisions: [
      "Keep deterministic scoring available on the CPU and detect optional accelerators as separate runtime capabilities.",
      "Use replay data to inspect the pipeline without implying physical-sensor validation.",
    ],
    evidence: [
      "The README documents a CSV replay command, JSON Lines output, and architecture/replay artifacts.",
      "A capability report identifies available runtimes; no model weights are bundled.",
    ],
    signals: ["Replay", "Edge runtime", "Deterministic scoring"],
    technologies: ["Python", "CSV replay", "CuPy optional backend", "ONNX Runtime optional backend"],
    boundary:
      "The included CSV is software replay data, not a physical-device result. The repository does not claim trained-model accuracy or hardware benchmark performance.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/edge-imu-anomaly/blob/main/README.md",
      },
      {
        label: "Architecture diagram",
        href: "https://github.com/AmDeep/edge-imu-anomaly/blob/main/docs/architecture.svg",
      },
      {
        label: "Replay output",
        href: "https://github.com/AmDeep/edge-imu-anomaly/blob/main/docs/replay-output.svg",
      },
      {
        label: "Runtime capability check",
        href: "https://github.com/AmDeep/edge-imu-anomaly/blob/main/src/imu_edge/runtime_backends.py",
      },
    ],
    reproduction: {
      shell: "PowerShell",
      command: '$env:PYTHONPATH = "src"\npython -m imu_edge.cli data\\imu.csv --window 8 --threshold 2.5',
      note: "The included CSV is software replay data, not a physical-device measurement.",
    },
  },
  "eeg-analysis": {
    challenge:
      "Review exploratory pain/no-pain EEG analysis without conflating a subject-held-out split with leakage-safe preprocessing.",
    design: [
      "The repository documents OpenNeuro ds005284 with 26 Biosemi subjects and a reproducible feature pipeline over C3, CZ, and C4.",
      "The public classification notebook records a LOSO model comparison, but source inspection shows VarianceThreshold and SelectKBest ANOVA-F are fit across all 781 epochs before the split.",
      "The README documents time-domain, spectral, multiscale, nonlinear, and connectivity feature families.",
    ],
    decisions: [
      "Keep the notebook's subject-held-out split distinct from its preprocessing: global feature filtering and supervised selection can expose held-out data and labels.",
      "The separate `06_biomarker_loso_ablation.py` source documents a fold-scoped validation path; it is not the source of the historical notebook comparison values.",
    ],
    evidence: [
      "The notebook (Amar/04_classification_results.ipynb) records six historical LOSO model outputs; because selection was applied over all 781 epochs first, they are potentially label-leaked and not leakage-safe or validated performance.",
      "The separate ablation script and repository README describe a training-fold-only validation approach.",
    ],
    signals: ["Automated tests", "Evaluation"],
    technologies: ["Python", "OpenNeuro ds005284", "Biosemi EEG", "LOSO validation", "Feature engineering"],
    boundary:
      "The notebook comparison is historical output with a source-audited preprocessing leakage risk; it is not validated performance. This is exploratory research, not a clinically validated test or medical decision system. The interactive signal example on this site is synthetic and contains no participant data.",
    links: [
      {
        label: "Repository README",
        href: "https://github.com/AmDeep/EEG-Analysis-Review/blob/main/README.md",
      },
      {
        label: "Classification notebook · Amar/04_classification_results.ipynb",
        href: "https://github.com/AmDeep/EEG-Analysis-Review/blob/main/Amar/04_classification_results.ipynb",
      },
      {
        label: "Separate LOSO ablation script",
        href: "https://github.com/AmDeep/EEG-Analysis-Review/blob/main/Amar/06_biomarker_loso_ablation.py",
      },
      {
        label: "OpenNeuro dataset ds005284",
        href: "https://openneuro.org/datasets/ds005284",
      },
    ],
    reproduction: {
      shell: "Bash",
      command: "python -m pip install -r Amar/requirements.txt\npython Amar/06_biomarker_loso_ablation.py",
      note: "The repository requires Python 3.10+ and access to the dataset files or its documented downloader. Reproducing the analysis does not establish clinical validity.",
    },
  },
};
