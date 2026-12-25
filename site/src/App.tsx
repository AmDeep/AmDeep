import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Bot,
  Boxes,
  Code2,
  Command,
  Copy,
  Database,
  ExternalLink,
  GitFork,
  GitBranch,
  Menu,
  Pause,
  Play,
  Search,
  Star,
  Waypoints,
  Workflow,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  AnimatePresence,
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "motion/react";
import { caseStudies } from "./data/caseStudies";
import profileData from "./data/profile.json";
import RepositoryUniverse from "./RepositoryUniverse";
import ResearchSection from "./ResearchSection";
import TechnicalLabs from "./TechnicalLabs";
import TechnicalInsights from "./TechnicalInsights";
import CapabilitiesPage from "./CapabilitiesPage";
import { portfolioSiteUrl, projectPageUrl } from "./siteConfig";
import { MotionPreferences, RecruiterTour } from "./portfolio-v2";
import PortfolioVisual from "./PortfolioVisual";
import type {
  PortfolioData,
  PortfolioProject,
  PublicRepository,
} from "./types";

const ActivityCharts = lazy(() => import("./ActivityCharts"));
const AnimatedHeroTitle = lazy(() => import("./AnimatedHeroTitle"));
const NarrativeSequence = lazy(() => import("./NarrativeSequence"));
const data = profileData as PortfolioData;
const ranges = [7, 30, 90] as const;
type RangeDays = (typeof ranges)[number];
type DialogState =
  | { kind: "palette" }
  | { kind: "project"; project: PortfolioProject }
  | { kind: "compare" }
  | null;

type PaletteCommand =
  | {
      id: string;
      kind: "section";
      title: string;
      description: string;
      target: string;
    }
  | {
      id: string;
      kind: "project";
      title: string;
      description: string;
      project: PortfolioProject;
    };

type SystemStage = {
  id: string;
  label: string;
  description: string;
  category: string;
};

const systemStages: SystemStage[] = [
  {
    id: "context",
    label: "Context",
    description: "Retrieval examples keep source metadata and evidence visible.",
    category: "Retrieval",
  },
  {
    id: "proposal",
    label: "Proposal",
    description: "Agent labs make tool contracts and failure boundaries runnable.",
    category: "Agent systems",
  },
  {
    id: "validation",
    label: "Validation",
    description: "Schemas, limits, and postconditions gate model proposals.",
    category: "Robotics",
  },
  {
    id: "action",
    label: "Bounded action",
    description: "Deterministic controllers—not the model—own the final action.",
    category: "Robotics",
  },
];

const sectionCommands = [
  {
    id: "section-work",
    kind: "section" as const,
    title: "Selected work",
    description: "Open the project deep-dives and evidence filters.",
    target: "work",
  },
  {
    id: "section-principles",
    kind: "section" as const,
    title: "Engineering approach",
    description: "Inspect the principles behind the projects.",
    target: "principles",
  },
  {
    id: "section-insights",
    kind: "section" as const,
    title: "Evidence-linked technical insights",
    description: "Review engineering decisions alongside repository proof and stated limits.",
    target: "insights",
  },
  {
    id: "section-research",
    kind: "section" as const,
    title: "Career and research",
    description: "Browse source-linked roles, publications, and project milestones.",
    target: "research",
  },
  {
    id: "section-signals",
    kind: "section" as const,
    title: "Live repository signals",
    description: "Review the refreshed public GitHub snapshot.",
    target: "signals",
  },
  {
    id: "section-repositories",
    kind: "section" as const,
    title: "Repository explorer",
    description: "Search and filter the public repository list.",
    target: "repositories",
  },
  {
    id: "section-universe",
    kind: "section" as const,
    title: "Repository universe",
    description: "Explore curated projects by category, language, and documented methods.",
    target: "repository-universe",
  },
  {
    id: "section-labs",
    kind: "section" as const,
    title: "Interactive engineering labs",
    description: "Explore retrieval, agent, evaluation, EEG, and robotics walkthroughs.",
    target: "labs",
  },
  {
    id: "section-contact",
    kind: "section" as const,
    title: "Contact on LinkedIn",
    description: "Open the direct hiring and collaboration link.",
    target: "contact",
  },
];

const iconForCategory: Record<string, LucideIcon> = {
  "Agent systems": Bot,
  Retrieval: Database,
  Inference: Workflow,
  Robotics: Waypoints,
  "Edge vision": Boxes,
  "Edge sensing": Activity,
};

const evidenceFilters = [
  { id: "all", label: "All evidence" },
  { id: "verification", label: "Tests & evaluation" },
  { id: "replay", label: "Replay & fixtures" },
  { id: "boundaries", label: "Safety boundaries" },
  { id: "systems", label: "Edge & operations" },
] as const;

type EvidenceFilter = (typeof evidenceFilters)[number]["id"];

const evidenceTags: Record<EvidenceFilter, string[]> = {
  all: [],
  verification: ["Automated tests", "Evaluation", "Benchmarks"],
  replay: ["Replay"],
  boundaries: ["Safety gate", "Grounded copilot"],
  systems: ["Observability", "Edge runtime", "Deterministic scoring"],
};

const matchesEvidence = (project: PortfolioProject, filter: EvidenceFilter) => {
  if (filter === "all") return true;
  const signals = caseStudies[project.id]?.signals ?? [];
  return signals.some((signal) => evidenceTags[filter].includes(signal));
};

const normalizeFilterValue = (value: string) =>
  value.toLocaleLowerCase().replace(/[^a-z0-9]+/g, "");

const projectUsesTechnology = (project: PortfolioProject, technology: string) => {
  if (!technology) return true;
  const target = normalizeFilterValue(technology);
  const documented = [
    project.language ?? "",
    ...(caseStudies[project.id]?.technologies ?? []),
  ];
  return documented.some((item) => normalizeFilterValue(item) === target);
};

const repositoryUsesTechnology = (repository: PublicRepository, technology: string) => {
  if (!technology) return true;
  const target = normalizeFilterValue(technology);
  const exactMetadata = [repository.language ?? "", ...repository.topics]
    .some((item) => normalizeFilterValue(item) === target);
  return exactMetadata ||
    `${repository.name} ${repository.description}`
      .toLocaleLowerCase()
      .includes(technology.toLocaleLowerCase());
};

const filterForSignal: Record<string, EvidenceFilter> = {
  "Automated tests": "verification",
  Evaluation: "verification",
  Benchmarks: "verification",
  Replay: "replay",
  "Safety gate": "boundaries",
  "Grounded copilot": "boundaries",
  Observability: "systems",
  "Edge runtime": "systems",
  "Deterministic scoring": "systems",
};

const parseComparisonIds = (value: string | null, projects: PortfolioProject[]) => {
  const validIds = new Set(projects.map((project) => project.id));
  return [...new Set((value ?? "").split(",").map((id) => id.trim()).filter((id) => validIds.has(id)))].slice(0, 3);
};

const iconForStage: Record<string, LucideIcon> = {
  context: Database,
  proposal: Bot,
  validation: Code2,
  action: Waypoints,
};

const formatNumber = new Intl.NumberFormat("en-CA");
type MotionSettings = {
  paused: boolean;
  ambientIntensity: number;
  parallaxEnabled: boolean;
};

function readMotionSettings(): MotionSettings {
  const defaults: MotionSettings = { paused: false, ambientIntensity: 55, parallaxEnabled: true };
  if (typeof window === "undefined") return defaults;
  try {
    const parsed = JSON.parse(window.localStorage.getItem("amdeep-portfolio-motion") ?? "null");
    if (!parsed || typeof parsed !== "object") return defaults;
    return {
      paused: typeof parsed.paused === "boolean" ? parsed.paused : defaults.paused,
      ambientIntensity:
        typeof parsed.ambientIntensity === "number"
          ? Math.max(0, Math.min(100, parsed.ambientIntensity))
          : defaults.ambientIntensity,
      parallaxEnabled:
        typeof parsed.parallaxEnabled === "boolean"
          ? parsed.parallaxEnabled
          : defaults.parallaxEnabled,
    };
  } catch {
    return defaults;
  }
}

const formatDate = (value: string | null) => {
  if (!value) return "No push recorded";
  const date = new Date(value);
  return new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
};

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 18 }}
      whileInView={reduced ? undefined : { opacity: 1, y: 0 }}
      exit={reduced ? undefined : { opacity: 0, y: 10, scale: 0.985 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.48, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

function StatCard({
  label,
  value,
  note,
  icon: Icon,
  delay,
}: {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  delay: number;
}) {
  return (
    <Reveal delay={delay}>
      <article className="stat-card" aria-label={`${label}: ${value}. ${note}`}>
        <div className="stat-card__top">
          <span className="eyebrow">{label}</span>
          <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
        </div>
        <strong className="stat-card__value">{value}</strong>
        <span className="stat-card__note">{note}</span>
      </article>
    </Reveal>
  );
}

const architectureLabels: Record<string, string[]> = {
  "agent-systems": ["REQUEST", "POLICY", "TOOL", "VERIFY"],
  "retrieval-labs": ["QUERY", "RETRIEVE", "RERANK", "CITE"],
  "inference-portfolio": ["LOAD", "BATCH", "CACHE", "SERVE"],
  "ros2-navigation": ["MISSION", "WAYPOINT", "GUARD", "CONTROL"],
  "manipulation-gateway": ["TARGET", "LIMITS", "DRY RUN", "EXECUTE"],
  "edge-vision": ["FRAME", "METADATA", "SAFETY", "INSPECT"],
};

function ProjectArtwork({ project }: { project: PortfolioProject }) {
  const labels = architectureLabels[project.id] ?? ["INPUT", "PROCESS", "CHECK", "OUTPUT"];
  const gradientId = `project-glow-${project.id}`;
  const accent = project.color || "#5ed9c5";

  return (
    <motion.div
      className="project-card__artwork"
      layoutId={`project-artwork-${project.id}`}
      style={{ "--project-accent": accent } as CSSProperties}
      aria-hidden="true"
    >
      <svg viewBox="0 0 600 150" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={accent} stopOpacity=".17" />
            <stop offset="1" stopColor="#0d1721" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="600" height="150" rx="16" fill="#101b27" />
        <rect width="600" height="150" rx="16" fill={`url(#${gradientId})`} />
        <path className="artwork-path" d="M 68 64 H 532" />
        {labels.map((label, index) => {
          const x = 68 + index * 154.7;
          return (
            <g key={label}>
              <circle className="artwork-node-halo" cx={x} cy="64" r="27" />
              <circle className="artwork-node" cx={x} cy="64" r="20" />
              <text className="artwork-node-number" x={x} y="68">
                {String(index + 1).padStart(2, "0")}
              </text>
              <text className="artwork-node-label" x={x} y="113">
                {label}
              </text>
            </g>
          );
        })}
        <circle className="artwork-signal" cx="68" cy="64" r="3" />
      </svg>
    </motion.div>
  );
}

function ProjectCard({
  project,
  index,
  isCompared,
  parallaxEnabled,
  onOpen,
  onSelectSignal,
  onToggleCompare,
}: {
  project: PortfolioProject;
  index: number;
  isCompared: boolean;
  parallaxEnabled: boolean;
  onOpen: (project: PortfolioProject) => void;
  onSelectSignal: (signal: string) => void;
  onToggleCompare: (project: PortfolioProject) => void;
}) {
  const Icon = iconForCategory[project.category] ?? Code2;
  const detail = caseStudies[project.id];
  const reduced = useReducedMotion();
  const tiltX = useSpring(0, { stiffness: 160, damping: 22, mass: 0.65 });
  const tiltY = useSpring(0, { stiffness: 160, damping: 22, mass: 0.65 });
  return (
    <Reveal delay={(index % 3) * 0.06}>
      <motion.article
        className="project-card"
        id={`project-${project.id}`}
        layout
        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
        style={{
          rotateX: reduced || !parallaxEnabled ? 0 : tiltX,
          rotateY: reduced || !parallaxEnabled ? 0 : tiltY,
          transformPerspective: 1050,
        }}
        onPointerMove={(event) => {
          if (reduced || !parallaxEnabled || event.pointerType === "touch") return;
          const bounds = event.currentTarget.getBoundingClientRect();
          const x = (event.clientX - bounds.left) / bounds.width - 0.5;
          const y = (event.clientY - bounds.top) / bounds.height - 0.5;
          tiltX.set(y * -2.6);
          tiltY.set(x * 2.6);
          event.currentTarget.style.setProperty("--pointer-x", `${(x + 0.5) * 100}%`);
          event.currentTarget.style.setProperty("--pointer-y", `${(y + 0.5) * 100}%`);
        }}
        onPointerLeave={() => {
          tiltX.set(0);
          tiltY.set(0);
        }}
      >
        {detail && <ProjectArtwork project={project} />}
        <div className="project-card__head">
          <span className="project-card__icon">
            <Icon aria-hidden="true" size={19} />
          </span>
          <span className="project-card__category">{project.category}</span>
          <a
            className="icon-link"
            href={project.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${project.name} repository`}
          >
            <ArrowUpRight aria-hidden="true" size={18} />
          </a>
        </div>
        <p className="project-card__scope">{project.scope}</p>
        <h3>
          <a href={project.url} target="_blank" rel="noreferrer">
            {project.name}
          </a>
        </h3>
        <p className="project-card__summary">{project.summary}</p>
        {detail?.signals.length ? (
          <ul className="project-card__signals" aria-label={`Evidence signals for ${project.name}`}>
            {detail.signals.map((signal) => (
              <li key={signal}>
                {filterForSignal[signal] ? (
                  <button
                    type="button"
                    className="project-card__signal"
                    aria-label={`Filter by ${signal} evidence`}
                    onClick={() => onSelectSignal(signal)}
                  >
                    {signal}
                  </button>
                ) : signal}
              </li>
            ))}
          </ul>
        ) : null}
        <div className="project-card__proof">
          <span className="proof-label">Evidence</span>
          <p>{project.evidence}</p>
        </div>
        <button
          className="project-card__deep-dive"
          type="button"
          onClick={() => onOpen(project)}
          aria-label={`Open technical case study for ${project.name}`}
        >
          Technical case study <ArrowRight aria-hidden="true" size={15} />
        </button>
        <a
          className="project-card__deep-dive project-card__deep-dive--page"
          href={projectPageUrl(project.id)}
          aria-label={`Open the static project page for ${project.name}`}
        >
          Project page <ArrowUpRight aria-hidden="true" size={15} />
        </a>
        <button
          className={`project-card__compare${isCompared ? " is-selected" : ""}`}
          type="button"
          aria-pressed={isCompared}
          aria-label={`${isCompared ? "Remove from comparison" : "Add to comparison"}: ${project.name}`}
          onClick={() => onToggleCompare(project)}
        >
          {isCompared ? "Selected for comparison" : "Add to comparison"}
        </button>
        <div className="project-card__footer">
          {project.language && <span>{project.language}</span>}
          <span>
            <Star aria-hidden="true" size={13} /> {formatNumber.format(project.stars)}
          </span>
          <span className="repo-date">Pushed {formatDate(project.pushedAt)}</span>
        </div>
      </motion.article>
    </Reveal>
  );
}

function RepoRow({ repository }: { repository: PublicRepository }) {
  const detail = repository.description || repository.topics?.slice(0, 3).join(" · ");
  return (
    <a
      className="repo-row"
      href={repository.url}
      target="_blank"
      rel="noreferrer"
    >
      <div className="repo-row__main">
        <span className="repo-row__title">
          <GitBranch aria-hidden="true" size={16} />
          {repository.name}
          {repository.archived && <span className="archived-tag">Archived</span>}
        </span>
        {detail && <span className="repo-row__description">{detail}</span>}
      </div>
      <div className="repo-row__meta">
        {repository.language && <span className="language-dot">{repository.language}</span>}
        <span>
          <Star aria-hidden="true" size={13} /> {formatNumber.format(repository.stars)}
        </span>
        <span>
          <GitFork aria-hidden="true" size={13} /> {formatNumber.format(repository.forks)}
        </span>
        <span className="repo-date">{formatDate(repository.pushedAt)}</span>
        <ExternalLink aria-hidden="true" size={15} />
      </div>
    </a>
  );
}

function PortfolioDashboard({ dataset = data }: { dataset?: PortfolioData }) {
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [selectedCategory, setSelectedCategory] = useState("All work");
  const [selectedEvidence, setSelectedEvidence] = useState<EvidenceFilter>("all");
  const [selectedTechnology, setSelectedTechnology] = useState("");
  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("All languages");
  const [repositoryMonth, setRepositoryMonth] = useState("");
  const [sortBy, setSortBy] = useState("recent");
  const [visibleCount, setVisibleCount] = useState(12);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareFeedback, setCompareFeedback] = useState("");
  const [paletteQuery, setPaletteQuery] = useState("");
  const [activeCommand, setActiveCommand] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreNavOpen, setMoreNavOpen] = useState(false);
  const [activeStageId, setActiveStageId] = useState("validation");
  const [motionSettings, setMotionSettings] = useState<MotionSettings>({
    paused: false,
    ambientIntensity: 55,
    parallaxEnabled: true,
  });
  const [motionSettingsReady, setMotionSettingsReady] = useState(false);
  const motionPaused = motionSettings.paused;
  const setMotionPaused = (action: boolean | ((previous: boolean) => boolean)) =>
    setMotionSettings((current) => ({
      ...current,
      paused: typeof action === "function" ? action(current.paused) : action,
    }));
  const [visualizationResetKey, setVisualizationResetKey] = useState(0);
  const [pageVisible, setPageVisible] = useState(true);
  const [activeSection, setActiveSection] = useState("work");
  const [copyFeedback, setCopyFeedback] = useState("");
  const [filterLinkFeedback, setFilterLinkFeedback] = useState("");
  const [locationReady, setLocationReady] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const caseHistoryPushed = useRef(false);
  const comparisonHistoryPushed = useRef(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const heroTiltX = useSpring(0, { stiffness: 170, damping: 22, mass: 0.65 });
  const heroTiltY = useSpring(0, { stiffness: 170, damping: 22, mass: 0.65 });
  const snapshot = dataset.snapshot;

  useEffect(() => {
    setMotionSettings(readMotionSettings());
    setMotionSettingsReady(true);
  }, []);

  useEffect(() => {
    if (!motionSettingsReady) return;
    try {
      window.localStorage.setItem("amdeep-portfolio-motion", JSON.stringify(motionSettings));
    } catch {
      // Preferences remain available for the current page when storage is disabled.
    }
  }, [motionSettings, motionSettingsReady]);

  useEffect(() => {
    const syncVisibility = () => setPageVisible(document.visibilityState === "visible");
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, []);

  useEffect(() => {
    if (reduced || motionPaused || typeof window === "undefined") return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void Promise.all([import("lenis"), import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([lenisModule, gsapModule, triggerModule]) => {
        if (disposed) return;
        const { gsap } = gsapModule;
        const { ScrollTrigger } = triggerModule;
        gsap.registerPlugin(ScrollTrigger);
        const lenis = new lenisModule.default({
          anchors: true,
          autoRaf: false,
          smoothWheel: true,
          syncTouch: false,
          wheelMultiplier: 0.82,
        });
        const tick = (time: number) => {
          if (document.visibilityState !== "visible") return;
          lenis.raf(time * 1000);
          ScrollTrigger.update();
        };
        const syncVisibility = () => {
          if (document.visibilityState === "visible") lenis.start();
          else lenis.stop();
        };
        gsap.ticker.add(tick);
        document.addEventListener("visibilitychange", syncVisibility);
        syncVisibility();
        cleanup = () => {
          gsap.ticker.remove(tick);
          document.removeEventListener("visibilitychange", syncVisibility);
          lenis.destroy();
        };
      },
    ).catch(() => {
      // Native scrolling remains fully functional if the optional smooth-scroll chunk is unavailable.
    });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [motionPaused, reduced]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const ids = [
      "work",
      "recruiter-tour",
      "insights",
      "research",
      "repository-universe",
      "labs",
      "signals",
      "repositories",
      "view-controls",
      "contact",
    ];
    const sections = ids
      .map((id) => document.getElementById(id))
      .filter((section): section is HTMLElement => Boolean(section));
    const observer = new IntersectionObserver(
      (entries) => {
        const current = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top)[0];
        if (current) setActiveSection(current.target.id);
      },
      { rootMargin: "-18% 0px -68% 0px", threshold: [0, 0.1, 0.35] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const categories = useMemo(
    () => ["All work", ...new Set(dataset.projects.map((project) => project.category))],
    [dataset.projects],
  );

  const visibleProjects = useMemo(
    () => {
      return dataset.projects.filter((project) => {
        const matchesCategory =
          selectedCategory === "All work" || project.category === selectedCategory;
        return (
          matchesCategory &&
          matchesEvidence(project, selectedEvidence) &&
          projectUsesTechnology(project, selectedTechnology)
        );
      });
    },
    [dataset.projects, selectedCategory, selectedEvidence, selectedTechnology],
  );

  const categoryCounts = useMemo(
    () => new Map(categories.map((category) => [
      category,
      dataset.projects.filter((project) =>
        (category === "All work" || project.category === category) &&
        matchesEvidence(project, selectedEvidence) &&
        projectUsesTechnology(project, selectedTechnology),
      ).length,
    ])),
    [categories, dataset.projects, selectedEvidence, selectedTechnology],
  );

  const evidenceCounts = useMemo(
    () => new Map(evidenceFilters.map((filter) => [
      filter.id,
      dataset.projects.filter((project) =>
        (selectedCategory === "All work" || project.category === selectedCategory) &&
        projectUsesTechnology(project, selectedTechnology) &&
        matchesEvidence(project, filter.id),
      ).length,
    ])),
    [dataset.projects, selectedCategory, selectedTechnology],
  );

  const compareProjects = useMemo(
    () => compareIds
      .map((id) => dataset.projects.find((project) => project.id === id))
      .filter((project): project is PortfolioProject => Boolean(project)),
    [compareIds, dataset.projects],
  );

  const languages = useMemo(
    () => ["All languages", ...dataset.snapshot.languages.map((item) => item.name)],
    [dataset.snapshot.languages],
  );

  const paletteCommands = useMemo<PaletteCommand[]>(
    () => [
      ...sectionCommands,
      ...dataset.projects.map((project) => ({
        id: `project-${project.id}`,
        kind: "project" as const,
        title: project.name,
        description: `${project.category} · ${project.scope}`,
        project,
      })),
    ],
    [dataset.projects],
  );
  const matchedCommands = useMemo(() => {
    const query = paletteQuery.trim().toLocaleLowerCase();
    if (!query) return paletteCommands;
    return paletteCommands.filter((command) =>
      `${command.title} ${command.description}`.toLocaleLowerCase().includes(query),
    );
  }, [paletteCommands, paletteQuery]);

  const filteredRepositories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    const projectRepoNames = new Set(
      visibleProjects.map((project) => project.repo.toLocaleLowerCase()),
    );
    const rows = dataset.repositories.filter((repo) => {
      const matchesQuery =
        !query ||
        repo.name.toLocaleLowerCase().includes(query) ||
        repo.description.toLocaleLowerCase().includes(query) ||
        (repo.topics ?? []).some((topic) => topic.toLocaleLowerCase().includes(query)) ||
        (repo.language ?? "").toLocaleLowerCase().includes(query);
      const matchesLanguage = language === "All languages" || repo.language === language;
      const matchesMonth = !repositoryMonth || repo.pushedAt?.slice(0, 7) === repositoryMonth;
      const matchesProjectCategory =
        selectedCategory === "All work" ||
        projectRepoNames.has(repo.name.toLocaleLowerCase());
      const matchesTechnology =
        !selectedTechnology ||
        repositoryUsesTechnology(repo, selectedTechnology) ||
        projectRepoNames.has(repo.name.toLocaleLowerCase());
      return (
        matchesQuery &&
        matchesLanguage &&
        matchesMonth &&
        matchesProjectCategory &&
        matchesTechnology
      );
    });
    return rows.sort((a, b) => {
      if (sortBy === "stars") return b.stars - a.stars || a.name.localeCompare(b.name);
      if (sortBy === "name") return a.name.localeCompare(b.name);
      return (b.pushedAt ?? "").localeCompare(a.pushedAt ?? "");
    });
  }, [
    dataset.repositories,
    language,
    repositoryMonth,
    search,
    selectedCategory,
    selectedTechnology,
    sortBy,
    visibleProjects,
  ]);

  const recentCount =
    rangeDays === 7
      ? snapshot.repositoriesPushed7d
      : rangeDays === 30
        ? snapshot.repositoriesPushed30d
        : snapshot.repositoriesPushed90d;

  const chartData = snapshot.monthlyLatestPushes;

  const generatedAt = new Date(dataset.generatedAt);
  const readableGeneratedAt = new Intl.DateTimeFormat("en-CA", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(generatedAt);

  const activeStage =
    systemStages.find((stage) => stage.id === activeStageId) ?? systemStages[2];
  const activeStageIndex = systemStages.findIndex((stage) => stage.id === activeStage.id);
  const selectedProject = dialog?.kind === "project" ? dialog.project : null;
  const selectedCase = selectedProject ? caseStudies[selectedProject.id] : undefined;
  const selectedProjectIndex = selectedProject
    ? dataset.projects.findIndex((project) => project.id === selectedProject.id)
    : -1;
  const previousProject = selectedProjectIndex > 0
    ? dataset.projects[selectedProjectIndex - 1]
    : null;
  const nextProject = selectedProjectIndex >= 0 && selectedProjectIndex < dataset.projects.length - 1
    ? dataset.projects[selectedProjectIndex + 1]
    : null;

  useEffect(() => {
    const node = dialogRef.current;
    if (!node) return;

    if (dialog) {
      if (!node.open) node.showModal();
      requestAnimationFrame(() => {
        const selector =
          dialog.kind === "palette" ? "[data-palette-input]" : "[data-dialog-title]";
        node.querySelector<HTMLElement>(selector)?.focus();
      });
    } else if (node.open) {
      node.close();
    }
  }, [dialog]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const area = url.searchParams.get("area");
    const proof = url.searchParams.get("proof");
    const projectId = url.searchParams.get("case");
    const project = dataset.projects.find((item) => item.id === projectId);
    const initialCompareIds = parseComparisonIds(url.searchParams.get("compare"), dataset.projects);
    const compareView = url.searchParams.get("view") === "compare" && initialCompareIds.length >= 2;

    if (area && categories.includes(area)) setSelectedCategory(area);
    else url.searchParams.delete("area");

    if (proof && evidenceFilters.some((filter) => filter.id === proof)) {
      setSelectedEvidence(proof as EvidenceFilter);
    } else {
      url.searchParams.delete("proof");
    }

    if (project) {
      setDialog({ kind: "project", project });
      url.searchParams.delete("view");
    } else if (compareView) {
      setDialog({ kind: "compare" });
    } else {
      setDialog(null);
      url.searchParams.delete("view");
    }
    setCompareIds(initialCompareIds);
    if (initialCompareIds.length >= 2) {
      url.searchParams.set("compare", initialCompareIds.join(","));
    } else {
      url.searchParams.delete("compare");
    }
    caseHistoryPushed.current = false;
    comparisonHistoryPushed.current = false;

    if (url.toString() !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
    setLocationReady(true);
  }, [categories, dataset.projects]);

  useEffect(() => {
    if (!locationReady) return;
    const url = new URL(window.location.href);

    if (selectedCategory === "All work") url.searchParams.delete("area");
    else url.searchParams.set("area", selectedCategory);

    if (selectedEvidence === "all") url.searchParams.delete("proof");
    else url.searchParams.set("proof", selectedEvidence);

    if (compareProjects.length >= 2) url.searchParams.set("compare", compareProjects.map((project) => project.id).join(","));
    else url.searchParams.delete("compare");

    if (dialog?.kind === "project") {
      url.searchParams.set("case", dialog.project.id);
      url.searchParams.delete("view");
    } else if (dialog?.kind === "compare") {
      url.searchParams.delete("case");
      url.searchParams.set("view", "compare");
    } else {
      if (!caseHistoryPushed.current) url.searchParams.delete("case");
      if (!comparisonHistoryPushed.current) url.searchParams.delete("view");
    }
    if (url.toString() !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }, [compareProjects, dialog, locationReady, selectedCategory, selectedEvidence]);

  useEffect(() => {
    if (dialog?.kind === "compare" && compareProjects.length < 2) {
      setDialog(null);
      if (comparisonHistoryPushed.current) window.history.back();
    }
  }, [compareProjects.length, dialog]);

  useEffect(() => {
    const syncDialogFromHistory = () => {
      const url = new URL(window.location.href);
      const projectId = url.searchParams.get("case");
      const project = dataset.projects.find((item) => item.id === projectId);
      const restoredCompareIds = parseComparisonIds(url.searchParams.get("compare"), dataset.projects);
      const compareView = url.searchParams.get("view") === "compare" && restoredCompareIds.length >= 2;
      caseHistoryPushed.current = Boolean(
        project && window.history.state?.amdeepCaseDialog === project.id,
      );
      comparisonHistoryPushed.current = Boolean(
        compareView && window.history.state?.amdeepCompareDialog === true,
      );
      setCompareIds(restoredCompareIds);
      if (project) setDialog({ kind: "project", project });
      else if (compareView) setDialog({ kind: "compare" });
      else setDialog((current) =>
        current?.kind === "project" || current?.kind === "compare" ? null : current,
      );
    };
    window.addEventListener("popstate", syncDialogFromHistory);
    return () => window.removeEventListener("popstate", syncDialogFromHistory);
  }, [dataset.projects]);

  useEffect(() => {
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === "k") {
        event.preventDefault();
        setPaletteQuery("");
        setActiveCommand(0);
        setDialog({ kind: "palette" });
      }
    };
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, []);

  useEffect(() => {
    setActiveCommand(0);
  }, [paletteQuery]);

  const openProject = (project: PortfolioProject, replaceHistory = false) => {
    const url = new URL(window.location.href);
    url.searchParams.set("case", project.id);
    url.searchParams.delete("view");
    url.hash = "work";
    if (replaceHistory) {
      const state = caseHistoryPushed.current
        ? { amdeepCaseDialog: project.id }
        : window.history.state;
      window.history.replaceState(state, "", url);
    } else {
      window.history.pushState({ amdeepCaseDialog: project.id }, "", url);
      caseHistoryPushed.current = true;
      comparisonHistoryPushed.current = false;
    }
    setDialog({ kind: "project", project });
  };

  const openComparison = () => {
    if (compareProjects.length < 2) return;
    const url = new URL(window.location.href);
    url.searchParams.set("compare", compareProjects.map((project) => project.id).join(","));
    url.searchParams.set("view", "compare");
    url.searchParams.delete("case");
    url.hash = "work";
    window.history.pushState({ amdeepCompareDialog: true }, "", url);
    caseHistoryPushed.current = false;
    comparisonHistoryPushed.current = true;
    setDialog({ kind: "compare" });
  };

  const closeDialog = () => {
    const shouldReturnToPreviousLocation =
      (dialog?.kind === "project" && caseHistoryPushed.current) ||
      (dialog?.kind === "compare" && comparisonHistoryPushed.current);
    setDialog(null);
    if (shouldReturnToPreviousLocation) window.history.back();
  };

  const chooseCommand = (command: PaletteCommand) => {
    if (command.kind === "project") {
      openProject(command.project);
      return;
    }
    closeDialog();
    setMobileMenuOpen(false);
    document.getElementById(command.target)?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  };

  const selectSystemStage = (stage: SystemStage) => {
    setActiveStageId(stage.id);
    setSelectedCategory(stage.category);
  };

  const showRelatedWork = () => {
    document.getElementById("work")?.scrollIntoView({
      behavior: reduced ? "auto" : "smooth",
      block: "start",
    });
  };

  const copyProjectLink = async (project: PortfolioProject) => {
    const url = new URL(window.location.href);
    url.searchParams.set("case", project.id);
    url.hash = "work";
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopyFeedback("Case-study link copied.");
    } catch {
      setCopyFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  const copyRunCommand = async (command: string) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopyFeedback("Documented run command copied.");
    } catch {
      setCopyFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  const copyFilteredViewLink = async () => {
    const url = new URL(window.location.href);
    if (selectedCategory === "All work") url.searchParams.delete("area");
    else url.searchParams.set("area", selectedCategory);
    if (selectedEvidence === "all") url.searchParams.delete("proof");
    else url.searchParams.set("proof", selectedEvidence);
    url.searchParams.delete("case");
    url.hash = "work";

    try {
      await navigator.clipboard.writeText(url.toString());
      setFilterLinkFeedback("Filtered-view link copied.");
    } catch {
      setFilterLinkFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  const copyComparisonLink = async () => {
    if (compareProjects.length < 2) return;
    const url = new URL(window.location.href);
    url.searchParams.set("compare", compareProjects.map((project) => project.id).join(","));
    url.searchParams.set("view", "compare");
    url.searchParams.delete("case");
    url.hash = "work";
    try {
      await navigator.clipboard.writeText(url.toString());
      setCompareFeedback("Comparison link copied.");
    } catch {
      setCompareFeedback("Clipboard access is unavailable in this browser.");
    }
  };

  const selectSignalFilter = (signal: string) => {
    const filter = filterForSignal[signal];
    if (filter) setSelectedEvidence(filter);
  };

  const toggleProjectComparison = (project: PortfolioProject) => {
    if (compareIds.includes(project.id)) {
      setCompareIds(compareIds.filter((id) => id !== project.id));
      setCompareFeedback(`${project.name} removed from comparison.`);
      return;
    }
    if (compareIds.length >= 3) {
      setCompareFeedback("Compare up to three projects. Remove one before adding another.");
      return;
    }
    setCompareIds([...compareIds, project.id]);
    setCompareFeedback(`${project.name} added to comparison.`);
  };

  const openRepositoryFilter = () => {
    document.getElementById("repositories")?.scrollIntoView({
      behavior: reduced || motionPaused ? "auto" : "smooth",
      block: "start",
    });
  };

  const filterRepositoriesByLanguage = (selectedLanguage: string) => {
    if (!languages.includes(selectedLanguage)) return;
    setLanguage(selectedLanguage);
    setSelectedTechnology(selectedLanguage === "All languages" ? "" : selectedLanguage);
    setRepositoryMonth("");
    setSearch("");
    setVisibleCount(12);
    openRepositoryFilter();
  };

  const filterRepositoriesByMonth = (month: string) => {
    if (!snapshot.monthlyLatestPushes.some((item) => item.key === month)) return;
    setRepositoryMonth(month);
    setLanguage("All languages");
    setSelectedTechnology("");
    setSearch("");
    setVisibleCount(12);
    openRepositoryFilter();
  };

  const resetVisualizations = () => {
    setVisualizationResetKey((key) => key + 1);
    setSelectedCategory("All work");
    setSelectedEvidence("all");
    setSelectedTechnology("");
    setRepositoryMonth("");
    setLanguage("All languages");
    setSearch("");
    setVisibleCount(12);
  };

  const selectNavigationSection = (sectionId: string) => {
    setActiveSection(sectionId);
    setMobileMenuOpen(false);
    setMoreNavOpen(false);
  };

  return (
    <MotionConfig reducedMotion={motionPaused ? "always" : "user"}>
    <div
      className="app-shell"
      id="top"
      data-motion-paused={motionPaused}
      data-page-visible={pageVisible}
      data-parallax-enabled={motionSettings.parallaxEnabled}
      style={{ "--ambient-intensity": motionSettings.ambientIntensity / 100 } as CSSProperties}
    >
      <motion.div
        className="scroll-progress"
        style={{ scaleX: scrollYProgress }}
        aria-hidden="true"
      />
      <div className="ambient ambient--one" aria-hidden="true" />
      <div className="ambient ambient--two" aria-hidden="true" />
      <header className="site-header">
        <a className="wordmark" href="#top">
          <span className="wordmark__mark">A</span>
          <span>AMDEEP<span className="wordmark__dot">.</span></span>
        </a>
        <nav
          className={`main-nav${mobileMenuOpen ? " is-open" : ""}`}
          id="main-navigation"
          aria-label="Main navigation"
        >
          <a href="#work" aria-current={activeSection === "work" ? "location" : undefined} onClick={() => selectNavigationSection("work")}>Selected work</a>
          <a href="#recruiter-tour" aria-current={activeSection === "recruiter-tour" ? "location" : undefined} onClick={() => selectNavigationSection("recruiter-tour")}>Guided tours</a>
          <a href="#research" aria-current={activeSection === "research" ? "location" : undefined} onClick={() => selectNavigationSection("research")}>Career & research</a>
          <a href="#repository-universe" aria-current={activeSection === "repository-universe" ? "location" : undefined} onClick={() => selectNavigationSection("repository-universe")}>Project map</a>
          <a href="#labs" aria-current={activeSection === "labs" ? "location" : undefined} onClick={() => selectNavigationSection("labs")}>Interactive labs</a>
          <a href="#contact" aria-current={activeSection === "contact" ? "location" : undefined} onClick={() => selectNavigationSection("contact")}>Contact</a>
          <details
            className="nav-more"
            open={moreNavOpen}
            onToggle={(event) => setMoreNavOpen(event.currentTarget.open)}
          >
            <summary aria-current={["insights", "signals", "repositories", "view-controls"].includes(activeSection) ? "location" : undefined}>
              More
            </summary>
            <div className="nav-more__panel">
              <a href="#insights" aria-current={activeSection === "insights" ? "location" : undefined} onClick={() => selectNavigationSection("insights")}>Technical insights</a>
              <a href="#signals" aria-current={activeSection === "signals" ? "location" : undefined} onClick={() => selectNavigationSection("signals")}>Live signals</a>
              <a href="#repositories" aria-current={activeSection === "repositories" ? "location" : undefined} onClick={() => selectNavigationSection("repositories")}>Repository explorer</a>
              <a href="#view-controls" aria-current={activeSection === "view-controls" ? "location" : undefined} onClick={() => selectNavigationSection("view-controls")}>Motion settings</a>
              <a href={`${import.meta.env.BASE_URL}capabilities/`} onClick={() => { setMobileMenuOpen(false); setMoreNavOpen(false); }}>Capabilities</a>
            </div>
          </details>
        </nav>
        <div className="header-actions">
          <button
            className="mobile-menu-trigger"
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="main-navigation"
            aria-label={mobileMenuOpen ? "Close section navigation" : "Open section navigation"}
            onClick={() => {
              setMobileMenuOpen((open) => !open);
              setMoreNavOpen(false);
            }}
          >
            {mobileMenuOpen ? <X aria-hidden="true" size={17} /> : <Menu aria-hidden="true" size={17} />}
            <span>{mobileMenuOpen ? "Close" : "Menu"}</span>
          </button>
          <button
            className="palette-trigger"
            type="button"
            onClick={() => {
              setPaletteQuery("");
              setDialog({ kind: "palette" });
            }}
          >
            <Search aria-hidden="true" size={15} />
            <span>Jump to</span>
            <kbd><Command aria-hidden="true" size={11} /> K</kbd>
          </button>
          <a
            className="header-link"
            href="https://github.com/AmDeep"
            target="_blank"
            rel="noreferrer"
          >
            GitHub <ArrowUpRight aria-hidden="true" size={15} />
          </a>
        </div>
      </header>

      <main>
        <section className="hero section-wrap" aria-labelledby="hero-title">
          <div className="hero__copy">
            <div className="live-label">
              <span className="live-label__pulse" />
              PUBLIC PORTFOLIO · TORONTO
            </div>
            <Suspense fallback={<h1 id="hero-title">Applied AI &amp;<br /><span>systems<br />engineering.</span></h1>}>
              <AnimatedHeroTitle paused={motionPaused} />
            </Suspense>
            <p className="hero__lede">
              I build inspectable software across applied AI/ML, backend and full-stack product
              engineering, data systems, retrieval and agents, cloud delivery, and robotics—connecting
              research and architecture to tested implementations with clear evidence and limits.
            </p>
            <div className="hero__actions">
              <a
                className="button button--primary"
                href="#work"
                onPointerMove={(event) => {
                  if (
                    reduced ||
                    motionPaused ||
                    !motionSettings.parallaxEnabled ||
                    event.pointerType === "touch"
                  ) return;
                  const bounds = event.currentTarget.getBoundingClientRect();
                  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
                  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
                  event.currentTarget.style.translate = `${x * 5}px ${y * 4}px`;
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.translate = "0px 0px";
                }}
              >
                Explore selected work <ArrowDown aria-hidden="true" size={16} />
              </a>
              <a
                className="button button--quiet"
                href="https://github.com/AmDeep"
                target="_blank"
                rel="noreferrer"
              >
                <GitBranch aria-hidden="true" size={16} /> GitHub profile
              </a>
              <a
                className="button button--quiet"
                href="https://www.linkedin.com/in/a-s-70a471a3/"
                target="_blank"
                rel="noreferrer"
              >
                Connect on LinkedIn <ArrowUpRight aria-hidden="true" size={15} />
              </a>
              <a
                className="button button--quiet"
                href={new URL("resume.pdf", portfolioSiteUrl).toString()}
                download="Amardeep-Singh-Resume.pdf"
              >
                Download résumé <ArrowDown aria-hidden="true" size={15} />
              </a>
            </div>
            <div className="hero__focus">
              <span>FOCUS</span>
              <p>Applied ML · Data · Product software · Retrieval · Agents · Inference · Robotics · Research</p>
            </div>
          </div>
          <motion.div
            className="hero-visual legacy-hero-visual"
            aria-hidden="true"
            inert
            role="group"
            aria-label="Interactive model-to-action system diagram"
            onPointerMove={(event) => {
              if (reduced || motionPaused || !motionSettings.parallaxEnabled || event.pointerType === "touch") return;
              const bounds = event.currentTarget.getBoundingClientRect();
              const x = (event.clientX - bounds.left) / bounds.width - 0.5;
              const y = (event.clientY - bounds.top) / bounds.height - 0.5;
              heroTiltY.set(x * 5);
              heroTiltX.set(y * -5);
            }}
            onPointerLeave={() => {
              heroTiltX.set(0);
              heroTiltY.set(0);
            }}
            initial={reduced ? false : { opacity: 0, scale: 0.96 }}
            animate={reduced ? undefined : { opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            style={{
              rotateX: reduced || !motionSettings.parallaxEnabled ? 0 : heroTiltX,
              rotateY: reduced || !motionSettings.parallaxEnabled ? 0 : heroTiltY,
              transformPerspective: 1100,
            }}
          >
            <div className="visual-orbit visual-orbit--outer" />
            <div className="visual-orbit visual-orbit--inner" />
            <div className="visual-core">
              <Workflow aria-hidden="true" size={29} />
              <span>MODEL<br />TO ACTION</span>
            </div>
            <div
              className="visual-stages"
              role="group"
              aria-label="Select a system stage. Use arrow keys to move through context, proposal, validation, and bounded action."
              onKeyDown={(event) => {
                const keyDelta: Record<string, number> = {
                  ArrowRight: 1,
                  ArrowDown: 1,
                  ArrowLeft: -1,
                  ArrowUp: -1,
                };
                const delta = keyDelta[event.key];
                if (delta === undefined) return;
                const buttons = Array.from(
                  event.currentTarget.querySelectorAll<HTMLButtonElement>("button"),
                );
                const focusedIndex = buttons.indexOf(event.target as HTMLButtonElement);
                if (focusedIndex < 0) return;
                event.preventDefault();
                const nextIndex =
                  (focusedIndex + delta + systemStages.length) % systemStages.length;
                const nextStage = systemStages[nextIndex];
                buttons[nextIndex]?.focus();
                selectSystemStage(nextStage);
              }}
            >
              {systemStages.map((stage) => {
                const Icon = iconForStage[stage.id] ?? Code2;
                const position = {
                  context: "top",
                  validation: "right",
                  action: "bottom",
                  proposal: "left",
                }[stage.id];
                return (
                  <motion.button
                    key={stage.id}
                    className={`visual-node visual-node--${position}${activeStageId === stage.id ? " is-active" : ""}`}
                    type="button"
                    aria-pressed={activeStageId === stage.id}
                    onClick={() => selectSystemStage(stage)}
                    whileTap={reduced ? undefined : { scale: 0.96 }}
                  >
                    <span className="visual-node__icon"><Icon aria-hidden="true" size={15} /></span>
                    {stage.label}
                  </motion.button>
                );
              })}
            </div>
            <div className="visual-signal" aria-hidden="true" />
            <div className="visual-caption">
              <div
                className="visual-caption__stage"
                role="group"
                aria-label={`Selected pipeline stage: ${activeStage.label}, ${activeStageIndex + 1} of ${systemStages.length}`}
              >
                <span>PIPELINE</span>
                <span className="visual-stage-meter" aria-hidden="true">
                  <span style={{ "--stage-progress": (activeStageIndex + 1) / systemStages.length } as CSSProperties} />
                </span>
                <span className="visual-caption__stage-count">
                  {String(activeStageIndex + 1).padStart(2, "0")} / {String(systemStages.length).padStart(2, "0")}
                </span>
              </div>
              <p aria-live="polite">{activeStage.description}</p>
              <button type="button" onClick={showRelatedWork}>
                Explore {activeStage.category} work <ArrowRight aria-hidden="true" size={13} />
              </button>
            </div>
            <button
              className="motion-toggle"
              type="button"
              aria-pressed={motionPaused}
              onClick={() => setMotionPaused((paused) => !paused)}
            >
              {motionPaused ? <Play aria-hidden="true" size={13} /> : <Pause aria-hidden="true" size={13} />}
              {motionPaused ? "Play motion" : "Pause motion"}
            </button>
          </motion.div>
          <Suspense fallback={<div className="portfolio-visual__skeleton" role="status">Loading interactive portfolio map…</div>}>
            <PortfolioVisual
              stages={systemStages}
              activeStage={activeStage}
              selectedCategory={selectedCategory}
              categories={categories.filter((category) => category !== "All work")}
              motionPaused={motionPaused}
              onSelectStage={selectSystemStage}
              onSelectCategory={setSelectedCategory}
              onToggleMotion={() => setMotionPaused((paused) => !paused)}
              onShowWork={showRelatedWork}
            />
          </Suspense>
        </section>

        <div className="section-wrap motion-preferences-section" id="view-controls">
          <MotionPreferences
            playing={!motionPaused}
            onPlayingChange={(playing) => setMotionPaused(!playing)}
            ambientIntensity={motionSettings.ambientIntensity}
            onAmbientIntensityChange={(ambientIntensity) =>
              setMotionSettings((current) => ({ ...current, ambientIntensity }))
            }
            parallaxEnabled={motionSettings.parallaxEnabled}
            onParallaxEnabledChange={(parallaxEnabled) =>
              setMotionSettings((current) => ({ ...current, parallaxEnabled }))
            }
            reducedMotion={Boolean(reduced)}
            onResetVisualizations={resetVisualizations}
          />
        </div>

        <section className="work section-wrap" id="work" aria-labelledby="work-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SELECTED WORK</p>
              <h2 id="work-title">Systems with inspectable decisions.</h2>
            </div>
            <p className="section-aside">
              {dataset.projects.length} code-first case studies. Filter by system area or by the evidence you want to inspect.
            </p>
          </div>
          <div className="work-filters">
            <div className="work-filter">
              <p className="work-filter__label">By system area</p>
              <div className="filter-row" role="group" aria-label="Filter projects by system area">
                {categories.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={`filter-chip ${selectedCategory === category ? "is-active" : ""}`}
                    aria-pressed={selectedCategory === category}
                    onClick={() => setSelectedCategory(category)}
                  >
                    {category}
                    <span className="filter-chip__count" aria-hidden="true">
                      {categoryCounts.get(category) ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="work-filter">
              <p className="work-filter__label">By evidence</p>
              <div className="filter-row" role="group" aria-label="Filter projects by evidence">
                {evidenceFilters.map((filter) => (
                  <button
                    key={filter.id}
                    type="button"
                    className={`filter-chip ${selectedEvidence === filter.id ? "is-active" : ""}`}
                    aria-pressed={selectedEvidence === filter.id}
                    onClick={() => setSelectedEvidence(filter.id)}
                  >
                    {filter.label}
                    <span className="filter-chip__count" aria-hidden="true">
                      {evidenceCounts.get(filter.id) ?? 0}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="work-filter-meta">
            <p className="work-results-count" role="status" aria-live="polite">
              {visibleProjects.length} of {dataset.projects.length} case studies shown
            </p>
            <div className="work-filter-share">
              {(selectedCategory !== "All work" || selectedEvidence !== "all" || selectedTechnology) && (
                <button
                  className="filter-link-button"
                  type="button"
                  onClick={() => {
                    setSelectedCategory("All work");
                    setSelectedEvidence("all");
                    setSelectedTechnology("");
                    setFilterLinkFeedback("");
                  }}
                >
                  Reset filters
                </button>
              )}
              <button className="filter-link-button" type="button" onClick={() => void copyFilteredViewLink()}>
                <Copy aria-hidden="true" size={14} />
                Copy filtered view link
              </button>
              <p className="filter-link-feedback" role="status" aria-live="polite">
                {filterLinkFeedback}
              </p>
            </div>
          </div>
          <AnimatePresence initial={false}>
            {compareProjects.length > 0 && (
              <motion.aside
                className="compare-tray"
                role="region"
                aria-label="Selected projects for comparison"
                initial={reduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? undefined : { opacity: 0, y: 8 }}
                transition={{ duration: 0.18 }}
              >
                <div className="compare-tray__intro">
                  <strong>Compare case studies</strong>
                  <span>{compareProjects.length} of 3 selected</span>
                </div>
                <div className="compare-tray__items">
                  {compareProjects.map((project) => (
                    <span className="compare-tray__item" key={project.id}>
                      {project.name}
                      <button
                        type="button"
                        aria-label={`Remove ${project.name} from comparison`}
                        onClick={() => toggleProjectComparison(project)}
                      >
                        <X aria-hidden="true" size={13} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="compare-tray__actions">
                  <button
                    className="compare-tray__primary"
                    type="button"
                    disabled={compareProjects.length < 2}
                    onClick={openComparison}
                  >
                    Compare selected
                  </button>
                  {compareProjects.length >= 2 && (
                    <button
                      className="compare-tray__clear"
                      type="button"
                      onClick={() => void copyComparisonLink()}
                    >
                      Copy comparison link
                    </button>
                  )}
                  <button
                    className="compare-tray__clear"
                    type="button"
                    onClick={() => {
                      setCompareIds([]);
                      setCompareFeedback("Comparison cleared.");
                    }}
                  >
                    Clear
                  </button>
                </div>
                <p className="compare-tray__feedback" role="status" aria-live="polite">
                  {compareFeedback}
                </p>
              </motion.aside>
            )}
          </AnimatePresence>
          <motion.div className="project-grid" layout>
            <AnimatePresence initial={false} mode="popLayout">
              {visibleProjects.map((project, index) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  index={index}
                  isCompared={compareIds.includes(project.id)}
                  parallaxEnabled={motionSettings.parallaxEnabled}
                  onOpen={openProject}
                  onSelectSignal={selectSignalFilter}
                  onToggleCompare={toggleProjectComparison}
                />
              ))}
            </AnimatePresence>
          </motion.div>
          {visibleProjects.length === 0 && (
            <div className="empty-state">
              <p>No projects match this combination of filters.</p>
              <button
                className="clear-filters"
                type="button"
                onClick={() => {
                  setSelectedCategory("All work");
                  setSelectedEvidence("all");
                }}
              >
                Reset project filters
              </button>
            </div>
          )}
        </section>

        <div className="section-wrap" id="recruiter-tour">
          <RecruiterTour
            projects={dataset.projects}
            caseStudies={caseStudies}
            contactHref="mailto:amardeeps5201@gmail.com"
            onOpenProject={openProject}
          />
        </div>

        <div className="section-wrap">
          <RepositoryUniverse
            key={`repository-universe-${visualizationResetKey}`}
            projects={dataset.projects}
            onOpenProject={openProject}
            activePortfolioCategory={selectedCategory}
            onSelectPortfolioCategory={setSelectedCategory}
            selectedTechnology={selectedTechnology}
            onSelectTechnology={(technology) => {
              setSelectedTechnology(technology);
              setSelectedCategory("All work");
              setLanguage(languages.includes(technology) ? technology : "All languages");
              setRepositoryMonth("");
              setSearch("");
              setVisibleCount(12);
            }}
            paused={motionPaused}
          />
        </div>

        <TechnicalLabs key={`technical-labs-${visualizationResetKey}`} />

        <TechnicalInsights projects={dataset.projects} onOpenProject={openProject} />

        <ResearchSection key={`research-${visualizationResetKey}`} />

        <section className="principles section-wrap" aria-labelledby="principles-title">
          <div className="principles-card">
            <div className="principles-card__intro">
              <p className="eyebrow">ENGINEERING APPROACH</p>
              <h2 id="principles-title">A model can propose.<br /><span>Systems still need proof.</span></h2>
            </div>
            <Suspense fallback={<div className="principle-list">
              <div><span>01</span><p>Keep model output structured and inspectable.</p></div>
              <div><span>02</span><p>Validate proposals before tool or actuator boundaries.</p></div>
              <div><span>03</span><p>Use tests, replay, and explicit limitations as evidence.</p></div>
            </div>}>
              <NarrativeSequence active={!reduced && !motionPaused && pageVisible}>
                <div data-narrative-step><span>01</span><p>Keep model output structured and inspectable.</p></div>
                <div data-narrative-step><span>02</span><p>Validate proposals before tool or actuator boundaries.</p></div>
                <div data-narrative-step><span>03</span><p>Use tests, replay, and explicit limitations as evidence.</p></div>
              </NarrativeSequence>
            </Suspense>
          </div>
        </section>

        <section className="metrics section-wrap" id="signals" aria-labelledby="signals-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">LIVE REPOSITORY SIGNALS</p>
              <h2 id="signals-title">Activity, with the definition attached.</h2>
            </div>
            <div className="freshness">
              <span className="freshness__dot" />
              Snapshot updated {readableGeneratedAt} UTC
            </div>
          </div>
          <div className="stats-grid">
            <StatCard
              label="Original public repos"
              value={formatNumber.format(snapshot.originalPublicRepositories)}
              note="Owned · public · non-fork"
              icon={Boxes}
              delay={0}
            />
            <StatCard
              label="Stars"
              value={formatNumber.format(snapshot.stars)}
              note="Across original public repos"
              icon={Star}
              delay={0.06}
            />
            <StatCard
              label="Primary languages"
              value={formatNumber.format(snapshot.primaryLanguageCount)}
              note="Counted by repository"
              icon={Code2}
              delay={0.12}
            />
            <StatCard
              label={`Repos pushed · ${rangeDays} days`}
              value={formatNumber.format(recentCount)}
              note="Based on each repo's latest push"
              icon={Activity}
              delay={0.18}
            />
          </div>

          <div className="metric-controls">
            <span>Recent repository pushes</span>
            <div className="segmented-control" role="group" aria-label="Recent-push summary window">
              {ranges.map((range) => (
                <button
                  key={range}
                  type="button"
                  aria-pressed={rangeDays === range}
                  onClick={() => setRangeDays(range)}
                >
                  {range}d
                </button>
              ))}
            </div>
          </div>
          <p className="metric-definition">
            Recent activity counts repositories by each repository’s latest push—not commit volume.
          </p>
          <Suspense fallback={<div className="dashboard-loading" role="status">Loading charts…</div>}>
            <ActivityCharts
              monthly={chartData}
              languages={snapshot.languages}
              onSelectLanguage={filterRepositoriesByLanguage}
              onSelectMonth={filterRepositoriesByMonth}
            />
          </Suspense>
        </section>

        <section className="repository-section section-wrap" id="repositories" aria-labelledby="repositories-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">PUBLIC REPOSITORY EXPLORER</p>
              <h2 id="repositories-title">Browse the rest of the work.</h2>
            </div>
            <p className="section-aside">
              {formatNumber.format(dataset.repositories.length)} owned public non-fork repositories in this snapshot.
            </p>
          </div>
          <div className="explorer-controls">
            <label className="search-field">
              <Search aria-hidden="true" size={17} />
              <input
                type="search"
                placeholder="Search name, description, topic, or language"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setVisibleCount(12);
                }}
                aria-label="Search public repositories"
              />
            </label>
            <label className="select-field">
              <span className="sr-only">Filter by primary language</span>
              <select
                aria-label="Filter by primary language"
                value={language}
                onChange={(event) => {
                  const selectedLanguage = event.target.value;
                  setLanguage(selectedLanguage);
                  setSelectedTechnology(selectedLanguage === "All languages" ? "" : selectedLanguage);
                  setVisibleCount(12);
                }}
              >
                {languages.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="select-field">
              <span className="sr-only">Filter by latest-push month</span>
              <select
                aria-label="Filter by latest-push month"
                value={repositoryMonth}
                onChange={(event) => {
                  setRepositoryMonth(event.currentTarget.value);
                  setLanguage("All languages");
                  setSelectedTechnology("");
                  setVisibleCount(12);
                }}
              >
                <option value="">All latest-push months</option>
                {snapshot.monthlyLatestPushes.map((item) => (
                  <option key={item.key} value={item.key}>{item.label} {item.key.slice(0, 4)} · {item.repositories}</option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span className="sr-only">Sort repositories</span>
              <select aria-label="Sort repositories" value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="recent">Most recently pushed</option>
                <option value="stars">Most stars</option>
                <option value="name">Name A–Z</option>
              </select>
            </label>
          </div>
          <div className="repo-results-row">
            <p className="results-count" role="status" aria-live="polite">
              Showing {Math.min(visibleCount, filteredRepositories.length)} of {filteredRepositories.length} matching repositories
              {repositoryMonth && ` · latest push ${repositoryMonth}`}
            </p>
            {(search || language !== "All languages" || selectedTechnology || selectedCategory !== "All work" || repositoryMonth || sortBy !== "recent") && (
              <button
                className="clear-filters"
                type="button"
                onClick={() => {
                  setSearch("");
                  setLanguage("All languages");
                  setSelectedTechnology("");
                  setSelectedCategory("All work");
                  setRepositoryMonth("");
                  setSortBy("recent");
                  setVisibleCount(12);
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="repo-list">
            {filteredRepositories.slice(0, visibleCount).map((repo) => (
              <RepoRow key={repo.name} repository={repo} />
            ))}
          </div>
          {filteredRepositories.length === 0 && (
            <div className="empty-state">
              <p>No repositories match those filters.</p>
              <button
                type="button"
                className="clear-filters"
                onClick={() => {
                  setSearch("");
                  setLanguage("All languages");
                  setSelectedTechnology("");
                  setRepositoryMonth("");
                  setSortBy("recent");
                  setVisibleCount(12);
                }}
              >
                Reset search and language
              </button>
            </div>
          )}
          {filteredRepositories.length > visibleCount && (
            <button
              className="button button--more"
              type="button"
              onClick={() => setVisibleCount((count) => count + 12)}
            >
              Show {Math.min(12, filteredRepositories.length - visibleCount)} more <ArrowDown aria-hidden="true" size={15} />
            </button>
          )}
        </section>

        <section className="profile-faq section-wrap" id="faq" aria-labelledby="faq-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">PROFILE GUIDE</p>
              <h2 id="faq-title">Common questions.</h2>
            </div>
            <p className="section-aside">
              Short answers link the public project evidence to the engineering areas shown here.
            </p>
          </div>
          <div className="profile-faq__items">
            <details>
              <summary>What kinds of systems does Amardeep build?</summary>
              <p>
                Software across applied AI, machine learning, retrieval, agent workflows, data engineering,
                inference, robotics, and research engineering.
              </p>
            </details>
            <details>
              <summary>How can I review the portfolio projects?</summary>
              <p>
                Each project page links to its public repository, documented implementation evidence,
                reproduction steps, and stated limitations.
              </p>
            </details>
            <details>
              <summary>What opportunities is Amardeep open to?</summary>
              <p>
                Senior and Staff engineering, applied AI/ML, systems architecture, forward-deployed and founding
                engineering, robotics, technical leadership, and consulting or fractional engineering engagements.
              </p>
            </details>
            <details>
              <summary>Are the EEG and robotics demonstrations based on live data or hardware?</summary>
              <p>
                No. The EEG trace is synthetic, and the robotics view uses illustrative 3D kinematics.
                Neither uses participant data nor connects to physical hardware.
              </p>
            </details>
            <details>
              <summary>How can I contact Amardeep?</summary>
              <p>
                Use the direct email or LinkedIn link, or download the résumé from the contact section.
              </p>
            </details>
          </div>
        </section>

        <section className="contact-cta section-wrap" id="contact" aria-labelledby="contact-title">
          <div>
            <p className="eyebrow">HIRING OR COLLABORATING?</p>
            <h2 id="contact-title">Let’s talk about systems that need evidence.</h2>
            <p>
              Open to Senior/Staff software, applied AI/ML, systems architecture, forward-deployed and founding roles,
              robotics, and fractional technical leadership. Reach me by email or LinkedIn.
            </p>
          </div>
          <div className="contact-cta__actions">
            <a
              className="button button--primary"
              href="mailto:amardeeps5201@gmail.com"
            >
              Email Amardeep <ArrowUpRight aria-hidden="true" size={16} />
            </a>
            <a
              className="button button--quiet"
              href="https://www.linkedin.com/in/a-s-70a471a3/"
              target="_blank"
              rel="noreferrer"
            >
              Connect on LinkedIn <ArrowUpRight aria-hidden="true" size={16} />
            </a>
            <a
              className="button button--quiet"
              href="https://github.com/AmDeep"
              target="_blank"
              rel="noreferrer"
            >
              Inspect the code <GitBranch aria-hidden="true" size={15} />
            </a>
            <a
              className="button button--quiet"
              href={new URL("resume.pdf", portfolioSiteUrl).toString()}
              download="Amardeep-Singh-Resume.pdf"
            >
              Download résumé <ArrowDown aria-hidden="true" size={15} />
            </a>
          </div>
        </section>
      </main>

      <dialog
        ref={dialogRef}
        className="site-dialog"
        aria-labelledby={
          dialog?.kind === "palette"
            ? "palette-title"
            : dialog?.kind === "compare"
              ? "compare-title"
              : "case-study-title"
        }
        onClose={closeDialog}
        onCancel={(event) => {
          event.preventDefault();
          closeDialog();
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {dialog?.kind === "palette" && (
            <motion.div
              key="command-palette"
              className="dialog-panel command-panel"
              initial={reduced ? false : { opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
            >
              <div className="dialog-heading">
                <div>
                  <p className="eyebrow">QUICK NAVIGATION</p>
                  <h2 id="palette-title" data-dialog-title tabIndex={-1}>Find a project or section</h2>
                </div>
                <button
                  className="dialog-close"
                  type="button"
                  aria-label="Close navigation search"
                  onClick={() => setDialog(null)}
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </div>
              <label className="command-search">
                <Search aria-hidden="true" size={17} />
                <input
                  data-palette-input
                  type="search"
                  role="combobox"
                  aria-label="Search projects and page sections"
                  aria-autocomplete="list"
                  aria-expanded="true"
                  aria-controls="command-results"
                  aria-activedescendant={matchedCommands[activeCommand]?.id}
                  placeholder="Type a project, technology, or section"
                  value={paletteQuery}
                  onChange={(event) => setPaletteQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      setActiveCommand((index) =>
                        Math.min(index + 1, Math.max(0, matchedCommands.length - 1)),
                      );
                    } else if (event.key === "ArrowUp") {
                      event.preventDefault();
                      setActiveCommand((index) => Math.max(0, index - 1));
                    } else if (event.key === "Enter" && matchedCommands[activeCommand]) {
                      event.preventDefault();
                      chooseCommand(matchedCommands[activeCommand]);
                    }
                  }}
                />
                <kbd>Esc</kbd>
              </label>
              <p className="command-count" role="status" aria-live="polite">
                {matchedCommands.length} {matchedCommands.length === 1 ? "result" : "results"}
              </p>
              <div
                className="command-results"
                id="command-results"
                role="listbox"
                aria-label="Search results"
              >
                {matchedCommands.map((command, index) => (
                  <div
                    key={command.id}
                    id={command.id}
                    className={`command-option${index === activeCommand ? " is-active" : ""}`}
                    role="option"
                    aria-selected={index === activeCommand}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveCommand(index)}
                    onClick={() => chooseCommand(command)}
                  >
                    <span className="command-option__icon">
                      {command.kind === "project"
                        ? <Code2 aria-hidden="true" size={16} />
                        : <ArrowUpRight aria-hidden="true" size={16} />}
                    </span>
                    <span className="command-option__copy">
                      <strong>{command.title}</strong>
                      <span>{command.description}</span>
                    </span>
                    <ArrowRight aria-hidden="true" size={15} />
                  </div>
                ))}
                {matchedCommands.length === 0 && (
                  <p className="command-empty">
                    No matches. Try “robotics”, “retrieval”, or a project name.
                  </p>
                )}
              </div>
              <div className="command-help">
                <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
                <span><kbd>↵</kbd> open</span>
                <span><kbd>Esc</kbd> close</span>
              </div>
            </motion.div>
          )}
          {dialog?.kind === "compare" && compareProjects.length >= 2 && (
            <motion.div
              key="project-comparison"
              className="dialog-panel comparison-panel"
              initial={reduced ? false : { opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
            >
              <div className="dialog-heading">
                <div>
                  <p className="eyebrow">SIDE-BY-SIDE REVIEW · {compareProjects.length} PROJECTS</p>
                  <h2 id="compare-title" data-dialog-title tabIndex={-1}>Compare selected case studies</h2>
                </div>
                <button
                  className="dialog-close"
                  type="button"
                  aria-label="Close project comparison"
                  onClick={closeDialog}
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </div>
              <div className="comparison-grid">
                {compareProjects.map((project) => {
                  const detail = caseStudies[project.id];
                  return (
                    <article className="comparison-card" key={project.id}>
                      <p className="eyebrow">{project.category}</p>
                      <h3>{project.name}</h3>
                      <dl>
                        <div><dt>Scope</dt><dd>{project.scope}</dd></div>
                        <div><dt>What it does</dt><dd>{project.summary}</dd></div>
                        <div><dt>Evidence</dt><dd>{project.evidence}</dd></div>
                        {detail && <div><dt>Signals</dt><dd>{detail.signals.join(" · ")}</dd></div>}
                        {detail && <div><dt>Limits</dt><dd>{detail.boundary}</dd></div>}
                        {detail?.links.length ? (
                          <div>
                            <dt>Inspect sources</dt>
                            <dd>
                              <ul className="comparison-sources">
                                {detail.links.map((link) => (
                                  <li key={link.href}>
                                    <a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>
                                  </li>
                                ))}
                              </ul>
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                      <div className="comparison-card__actions">
                        <a href={project.url} target="_blank" rel="noreferrer">
                          Open repository <ArrowUpRight aria-hidden="true" size={14} />
                        </a>
                        <button
                          type="button"
                          onClick={() => toggleProjectComparison(project)}
                          aria-label={`Remove ${project.name} from comparison`}
                        >
                          Remove
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              <p className="comparison-note">
                This compares the documented scope and evidence; it is not a ranking or a performance claim.
              </p>
            </motion.div>
          )}
          {selectedProject && selectedCase && (
            <motion.div
              key={`case-${selectedProject.id}`}
              className="dialog-panel case-study-panel"
              initial={reduced ? false : { opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
            >
              <div className="dialog-heading">
                <div>
                  <p className="eyebrow">{selectedProject.category} · CASE STUDY</p>
                  <h2 id="case-study-title" data-dialog-title tabIndex={-1}>{selectedProject.name}</h2>
                </div>
                <button
                  className="dialog-close"
                  type="button"
                  aria-label={`Close ${selectedProject.name} case study`}
                  onClick={closeDialog}
                >
                  <X aria-hidden="true" size={18} />
                </button>
              </div>
              <nav className="case-study-navigation" aria-label="Browse case studies">
                <button
                  className="case-study-navigation__button"
                  type="button"
                  disabled={!previousProject}
                  aria-label={previousProject ? `Previous case study: ${previousProject.name}` : "No previous case study"}
                  onClick={() => previousProject && openProject(previousProject, true)}
                >
                  Previous
                </button>
                <p>{selectedProjectIndex + 1} of {dataset.projects.length}</p>
                <button
                  className="case-study-navigation__button"
                  type="button"
                  disabled={!nextProject}
                  aria-label={nextProject ? `Next case study: ${nextProject.name}` : "No next case study"}
                  onClick={() => nextProject && openProject(nextProject, true)}
                >
                  Next
                </button>
              </nav>
              <div className="case-study-summary">
                <ProjectArtwork project={selectedProject} />
                <div>
                  <span className="case-study-scope">{selectedProject.scope}</span>
                  <span className="case-study-maturity">Maturity · {selectedProject.maturity}</span>
                  <p>{selectedCase.challenge}</p>
                </div>
              </div>
              <div className="case-study-grid">
                <section aria-labelledby="case-design-title">
                  <p className="eyebrow">SYSTEM DESIGN</p>
                  <h3 id="case-design-title">What the repository implements</h3>
                  <ul>
                    {selectedCase.design.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </section>
                <section aria-labelledby="case-decisions-title">
                  <p className="eyebrow">ENGINEERING INSIGHTS</p>
                  <h3 id="case-decisions-title">Decisions and trade-offs</h3>
                  <ul>
                    {selectedCase.decisions.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </section>
                <section aria-labelledby="case-evidence-title">
                  <p className="eyebrow">REVIEWABLE PROOF</p>
                  <h3 id="case-evidence-title">What to inspect</h3>
                  <ul>
                    {selectedCase.evidence.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </section>
                <section aria-labelledby="case-technologies-title">
                  <p className="eyebrow">TOOLBOX</p>
                  <h3 id="case-technologies-title">Documented tools and methods</h3>
                  <ul className="case-study-tech-list">
                    {selectedCase.technologies.map((item) => <li key={item}>{item}</li>)}
                  </ul>
                </section>
                <section className="case-study-boundary" aria-labelledby="case-boundary-title">
                  <p className="eyebrow">SCOPE BOUNDARY</p>
                  <h3 id="case-boundary-title">What this does not claim</h3>
                  <p>{selectedCase.boundary}</p>
                </section>
              </div>
              <motion.section
                className="case-study-reproduction"
                aria-labelledby="case-reproduction-title"
                initial={reduced ? false : { opacity: 0, y: 7 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, delay: 0.04 }}
              >
                <div className="case-study-reproduction__heading">
                  <div>
                    <p className="eyebrow">REPRODUCIBLE ENTRY POINT</p>
                    <h3 id="case-reproduction-title">Run from the repository README</h3>
                  </div>
                  <span>{selectedCase.reproduction.shell}</span>
                </div>
                <pre aria-label={`${selectedCase.reproduction.shell} run command`}>
                  <code>{selectedCase.reproduction.command}</code>
                </pre>
                <div className="case-study-reproduction__footer">
                  <p>{selectedCase.reproduction.note}</p>
                  <button
                    className="copy-link"
                    type="button"
                    aria-label={`Copy documented command for ${selectedProject.name}`}
                    onClick={() => void copyRunCommand(selectedCase.reproduction.command)}
                  >
                    <Copy aria-hidden="true" size={14} /> Copy command
                  </button>
                </div>
              </motion.section>
              <div className="case-study-footer">
                <div className="case-study-links">
                  {selectedCase.links.map((link) => (
                    <a key={link.href} href={link.href} target="_blank" rel="noreferrer">
                      {link.label}<ArrowUpRight aria-hidden="true" size={14} />
                    </a>
                  ))}
                </div>
                <button
                  className="copy-link"
                  type="button"
                  aria-label={`Copy link to ${selectedProject.name} case study`}
                  onClick={() => void copyProjectLink(selectedProject)}
                >
                  <Copy aria-hidden="true" size={14} /> Copy link
                </button>
              </div>
              <p className="copy-feedback" role="status" aria-live="polite">{copyFeedback}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </dialog>

      <footer className="site-footer section-wrap">
        <div>
          <a className="wordmark wordmark--footer" href="#top">
            <span className="wordmark__mark">A</span>
            <span>AMDEEP<span className="wordmark__dot">.</span></span>
          </a>
          <p>Applied AI · Systems engineering · Research · Robotics</p>
        </div>
        <div className="site-footer__meta">
          <span>Data source: GitHub public repository metadata</span>
          <div className="site-footer__links">
            <a href="https://www.linkedin.com/in/a-s-70a471a3/" target="_blank" rel="noreferrer">
              LinkedIn <ArrowUpRight aria-hidden="true" size={14} />
            </a>
            <a href="https://github.com/AmDeep" target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight aria-hidden="true" size={14} />
            </a>
          </div>
        </div>
      </footer>
    </div>
    </MotionConfig>
  );
}

export default function App({ dataset = data }: { dataset?: PortfolioData }) {
  const pathname = typeof window === "undefined" ? "" : window.location.pathname;
  if (/(?:^|\/)capabilities\/?$/.test(pathname)) {
    return <CapabilitiesPage dataset={dataset} />;
  }
  return <PortfolioDashboard dataset={dataset} />;
}

export { CapabilitiesPage };
