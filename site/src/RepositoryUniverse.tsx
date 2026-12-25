import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { PortfolioProject } from "./types";
import { ArrowUpRight, Check, ExternalLink, GitBranch, Search, Waypoints } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { select } from "d3-selection";
import { zoom, zoomIdentity } from "d3-zoom";
import type { ZoomBehavior } from "d3-zoom";
import { caseStudies } from "./data/caseStudies";
import { projectPageUrl } from "./siteConfig";
import {
  buildDocumentedRelationships,
  findShortestRelationshipPath,
  stableForceLayout,
} from "./repositoryGraph";
import type { DocumentedRelationship, GraphPoint } from "./repositoryGraph";
import "./RepositoryUniverse.css";

type RepositoryUniverseProps = {
  projects: PortfolioProject[];
  onOpenProject: (project: PortfolioProject) => void;
  activePortfolioCategory?: string;
  onSelectPortfolioCategory?: (category: string) => void;
  selectedTechnology?: string;
  onSelectTechnology?: (technology: string) => void;
  paused?: boolean;
};

type GraphTransform = { x: number; y: number; k: number };
type DragState = {
  id: string;
  pointerId: number;
  clientX: number;
  clientY: number;
  x: number;
  y: number;
};

export default function RepositoryUniverse({
  projects,
  onOpenProject,
  activePortfolioCategory = "All work",
  onSelectPortfolioCategory,
  selectedTechnology = "",
  onSelectTechnology,
  paused = false,
}: RepositoryUniverseProps) {
  const [activeCategory, setActiveCategory] = useState("All categories");
  const [activeMaturity, setActiveMaturity] = useState("All maturities");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "");
  const [relationshipView, setRelationshipView] = useState<"map" | "list" | "lanes">("map");
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [connectedOnly, setConnectedOnly] = useState(false);
  const [pathStart, setPathStart] = useState(projects[0]?.id ?? "");
  const [pathEnd, setPathEnd] = useState(projects[1]?.id ?? "");
  const [pathIds, setPathIds] = useState<string[] | null>(null);
  const [mapFeedback, setMapFeedback] = useState("");
  const [graphTransform, setGraphTransform] = useState<GraphTransform>({ x: 0, y: 0, k: 1 });
  const [positionOverrides, setPositionOverrides] = useState<Record<string, GraphPoint>>({});
  const [draggingNodeId, setDraggingNodeId] = useState("");
  const reducedMotion = useReducedMotion();
  const graphRef = useRef<HTMLDivElement>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<HTMLDivElement, unknown> | null>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());
  const previousTechnology = useRef(selectedTechnology);

  const categories = useMemo(
    () => [...new Set(projects.map((project) => project.category))],
    [projects],
  );
  useEffect(() => {
    const category = activePortfolioCategory === "All work" ? "All categories" : activePortfolioCategory;
    if (["All categories", ...categories].includes(category)) setActiveCategory(category);
  }, [activePortfolioCategory, categories]);

  useEffect(() => {
    if (previousTechnology.current === selectedTechnology) return;
    previousTechnology.current = selectedTechnology;
    setQuery(selectedTechnology);
  }, [selectedTechnology]);
  const maturities = useMemo(
    () => [...new Set(projects.map((project) => project.maturity))].sort(),
    [projects],
  );
  const technologiesByProject = useMemo(
    () =>
      Object.fromEntries(
        projects.map((project) => [project.id, caseStudies[project.id]?.technologies ?? []]),
      ),
    [projects],
  );
  const technologies = useMemo(
    () =>
      [...new Set(
        projects.flatMap((project) => [
          ...(project.language ? [project.language] : []),
          ...(caseStudies[project.id]?.technologies ?? []),
        ]),
      )].sort((left, right) => left.localeCompare(right)),
    [projects],
  );
  const baseFilteredProjects = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    return projects.filter((project) => {
      const matchesCategory =
        activeCategory === "All categories" || project.category === activeCategory;
      const matchesMaturity =
        activeMaturity === "All maturities" || project.maturity === activeMaturity;
      const matchesQuery =
        !term ||
        [
          project.name,
          project.repo,
          project.category,
          project.maturity,
          project.scope,
          project.summary,
          project.evidence,
          project.language ?? "",
          ...(caseStudies[project.id]?.technologies ?? []),
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(term);
      return matchesCategory && matchesMaturity && matchesQuery;
    });
  }, [activeCategory, activeMaturity, projects, query]);

  const baseRelationships = useMemo(
    () => buildDocumentedRelationships(baseFilteredProjects, technologiesByProject),
    [baseFilteredProjects, technologiesByProject],
  );
  const filteredProjects = useMemo(
    () =>
      connectedOnly
        ? baseFilteredProjects.filter((project) =>
            baseRelationships.some(
              (relationship) =>
                relationship.from.id === project.id || relationship.to.id === project.id,
            ),
          )
        : baseFilteredProjects,
    [baseFilteredProjects, baseRelationships, connectedOnly],
  );

  const selectedProject =
    filteredProjects.find((project) => project.id === selectedId) ?? filteredProjects[0];

  const selectProject = (project: PortfolioProject) => setSelectedId(project.id);

  const selectCategory = (category: string) => {
    setActiveCategory(category);
    onSelectPortfolioCategory?.(category === "All categories" ? "All work" : category);
  };

  const focusSelectedNode = () => {
    const project = selectedProject;
    const point = project ? mapPoints.get(project.id) : undefined;
    const graph = graphRef.current;
    if (!project || !point || !graph) return;
    const bounds = graph.getBoundingClientRect();
    const scale = Math.max(1.1, graphTransform.k);
    const transform = zoomIdentity
      .translate(bounds.width / 2 - (point.x / 1000) * bounds.width * scale, bounds.height / 2 - (point.y / 600) * bounds.height * scale)
      .scale(scale);
    if (zoomBehaviorRef.current) select(graph).call(zoomBehaviorRef.current.transform, transform);
    else setGraphTransform({ x: transform.x, y: transform.y, k: transform.k });
    requestAnimationFrame(() => nodeRefs.current.get(project.id)?.focus());
    setMapFeedback(`${project.name} centered and focused.`);
  };

  const groupedProjects = useMemo(() => {
    const groups = new Map<string, PortfolioProject[]>();
    for (const project of filteredProjects) {
      const group = groups.get(project.category) ?? [];
      group.push(project);
      groups.set(project.category, group);
    }
    return [...groups.entries()];
  }, [filteredProjects]);

  const relationships = useMemo<DocumentedRelationship[]>(
    () => buildDocumentedRelationships(filteredProjects, technologiesByProject),
    [filteredProjects, technologiesByProject],
  );
  const selectedRelationships = relationships.filter(
    (relationship) =>
      relationship.from.id === selectedProject?.id ||
      relationship.to.id === selectedProject?.id,
  );

  const mapPoints = useMemo(() => {
    const layout = stableForceLayout(filteredProjects.map((project) => project.id), relationships);
    for (const [id, point] of Object.entries(positionOverrides)) {
      if (layout.has(id)) layout.set(id, point);
    }
    return layout;
  }, [filteredProjects, positionOverrides, relationships]);
  const graphTransformRef = useRef(graphTransform);
  graphTransformRef.current = graphTransform;
  const dragStateRef = useRef<DragState | null>(null);
  const mapNodeIds = filteredProjects.map((project) => project.id);
  const shortestPath = useMemo(
    () => pathIds ?? findShortestRelationshipPath(mapNodeIds, relationships, pathStart, pathEnd),
    [mapNodeIds, pathEnd, pathIds, pathStart, relationships],
  );
  const shortestPathEdges = useMemo(() => {
    const edges = new Set<string>();
    for (let index = 0; index < (shortestPath?.length ?? 0) - 1; index += 1) {
      edges.add([shortestPath![index], shortestPath![index + 1]].sort().join("--"));
    }
    return edges;
  }, [shortestPath]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const view = url.searchParams.get("mapView");
    const initialQuery = url.searchParams.get("mapQuery");
    const initialCategory = url.searchParams.get("mapCategory");
    const initialMaturity = url.searchParams.get("mapMaturity");
    const initialConnectedOnly = url.searchParams.get("mapConnected") === "true";
    const initialProject = url.searchParams.get("mapProject");
    const initialNodes = (url.searchParams.get("mapNodes") ?? "")
      .split(",")
      .filter((id) => projects.some((project) => project.id === id))
      .slice(0, 8);
    const initialPath = (url.searchParams.get("mapPath") ?? "").split(",");
    const initialTransform = (url.searchParams.get("mapTransform") ?? "").split(",").map(Number);
    if (view === "map" || view === "list" || view === "lanes") setRelationshipView(view);
    if (initialQuery) setQuery(initialQuery);
    if (initialCategory && ["All categories", ...categories].includes(initialCategory)) setActiveCategory(initialCategory);
    if (initialMaturity && ["All maturities", ...maturities].includes(initialMaturity)) setActiveMaturity(initialMaturity);
    setConnectedOnly(initialConnectedOnly);
    if (initialProject && projects.some((project) => project.id === initialProject)) setSelectedId(initialProject);
    if (initialNodes.length) {
      setMultiSelectMode(true);
      setSelectedIds(initialNodes);
    }
    if (initialPath.length === 2 && initialPath.every((id) => projects.some((project) => project.id === id))) {
      setPathStart(initialPath[0]);
      setPathEnd(initialPath[1]);
    }
    if (
      initialTransform.length === 3 &&
      initialTransform.every(Number.isFinite) &&
      initialTransform[2] >= 0.5 &&
      initialTransform[2] <= 2.5
    ) {
      setGraphTransform({ x: initialTransform[0], y: initialTransform[1], k: initialTransform[2] });
    }
  }, [categories, maturities, projects]);

  useEffect(() => {
    if (relationshipView !== "map" || !graphRef.current) return;
    const graph = graphRef.current;
    const behavior = zoom<HTMLDivElement, unknown>()
      .scaleExtent([0.5, 2.5])
      .filter((event) => {
        const target = event.target;
        if (target instanceof Element && target.closest("[data-project-id]")) return false;
        return event.type === "wheel" || event.button === 0 || !event.button;
      })
      .on("zoom", (event) => {
        const { x, y, k } = event.transform;
        setGraphTransform({ x, y, k });
      });
    zoomBehaviorRef.current = behavior;
    select(graph).call(behavior);
    select(graph).on("dblclick.zoom", null);
    return () => {
      select(graph).on(".zoom", null);
      zoomBehaviorRef.current = null;
    };
  }, [relationshipView]);

  useEffect(() => {
    setPathIds(null);
    const ids = filteredProjects.map((project) => project.id);
    if (!ids.includes(pathStart)) setPathStart(ids[0] ?? "");
    if (!ids.includes(pathEnd)) setPathEnd(ids[1] ?? ids[0] ?? "");
  }, [activeCategory, activeMaturity, connectedOnly, filteredProjects, pathEnd, pathStart, query]);

  useEffect(() => {
    if (
      relationshipView !== "map" ||
      reducedMotion ||
      paused ||
      !graphRef.current ||
      typeof IntersectionObserver === "undefined"
    ) return;
    const graph = graphRef.current;
    let cancelled = false;
    let gsapContext: { revert: () => void } | undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import("gsap").then(({ gsap }) => {
        if (cancelled) return;
        gsapContext = gsap.context(() => {
          const edges = Array.from(graph.querySelectorAll<SVGPathElement>("[data-map-edge]"));
          const nodes = Array.from(graph.querySelectorAll<HTMLElement>("[data-map-node]"));
          if (edges.length > 0) {
            gsap.fromTo(
              edges,
              { strokeDasharray: 1, strokeDashoffset: 1, opacity: 0.12 },
              {
                strokeDasharray: 1,
                strokeDashoffset: 0,
                opacity: 1,
                duration: 0.72,
                stagger: 0.035,
                ease: "power2.out",
                clearProps: "strokeDasharray,strokeDashoffset",
              },
            );
          }
          if (nodes.length > 0) {
            gsap.fromTo(
              nodes,
              { autoAlpha: 0, scale: 0.94, y: 8 },
              {
                autoAlpha: 1,
                scale: 1,
                y: 0,
                duration: 0.42,
                stagger: 0.045,
                delay: 0.12,
                ease: "power2.out",
                clearProps: "opacity,visibility,transform",
              },
            );
          }
        }, graph);
      }).catch(() => {
        // The map stays fully usable if the optional animation chunk cannot load.
      });
    }, { threshold: 0.18 });
    observer.observe(graph);
    return () => {
      cancelled = true;
      observer.disconnect();
      gsapContext?.revert();
    };
  }, [relationshipView, reducedMotion, paused, filteredProjects, relationships]);

  const chooseRelationshipProject = (project: PortfolioProject) => {
    setSelectedId(project.id);
    document.getElementById("repository-universe-details")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  };

  const toggleProjectSelection = (project: PortfolioProject) => {
    setSelectedId(project.id);
    if (!multiSelectMode) {
      setSelectedIds([]);
      return;
    }
    setSelectedIds((current) =>
      current.includes(project.id)
        ? current.filter((id) => id !== project.id)
        : [...current, project.id].slice(-8),
    );
  };

  const calculateShortestPath = () => {
    const path = findShortestRelationshipPath(mapNodeIds, relationships, pathStart, pathEnd);
    setPathIds(path);
    if (!path) {
      setMapFeedback("No documented technology path connects those projects in this filtered view.");
      return;
    }
    setSelectedIds(path);
    setMultiSelectMode(true);
    setSelectedId(path[0]);
    setMapFeedback(`Shortest documented path: ${path.map((id) => projects.find((project) => project.id === id)?.name ?? id).join(" → ")}.`);
  };

  const resetGraphView = () => {
    setPositionOverrides({});
    setPathIds(null);
    setSelectedIds([]);
    setMultiSelectMode(false);
    setMapFeedback("Graph layout and camera view reset.");
    if (graphRef.current && zoomBehaviorRef.current) {
      select(graphRef.current).call(zoomBehaviorRef.current.transform, zoomIdentity);
    } else {
      setGraphTransform({ x: 0, y: 0, k: 1 });
    }
  };

  const copyMapLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("mapView", relationshipView);
    url.searchParams.set("mapCategory", activeCategory);
    url.searchParams.set("mapMaturity", activeMaturity);
    url.searchParams.set("mapConnected", String(connectedOnly));
    if (query) url.searchParams.set("mapQuery", query);
    else url.searchParams.delete("mapQuery");
    url.searchParams.set("mapProject", selectedProject?.id ?? "");
    if (selectedIds.length) url.searchParams.set("mapNodes", selectedIds.join(","));
    else url.searchParams.delete("mapNodes");
    url.searchParams.set("mapPath", `${pathStart},${pathEnd}`);
    url.searchParams.set(
      "mapTransform",
      `${graphTransform.x.toFixed(1)},${graphTransform.y.toFixed(1)},${graphTransform.k.toFixed(3)}`,
    );
    url.hash = "repository-universe";
    try {
      await navigator.clipboard.writeText(url.toString());
      setMapFeedback("Shareable map URL copied.");
    } catch {
      setMapFeedback("Clipboard access is unavailable. The current map filters remain visible here.");
    }
  };

  const downloadMap = async (format: "svg" | "png") => {
    const pointFor = (id: string) => mapPoints.get(id);
    const nodesSvg = filteredProjects.map((project) => {
      const point = pointFor(project.id);
      if (!point) return "";
      const x = point.x;
      const y = point.y;
      const label = project.name.replace(/[<>&'"]/g, (character) => ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "'": "&apos;",
        '"': "&quot;",
      })[character] ?? character);
      return `<g><circle cx="${x}" cy="${y}" r="9" fill="#5ed9c5"/><text x="${x + 13}" y="${y + 4}" fill="#eef4f7" font-size="13" font-family="sans-serif">${label}</text></g>`;
    }).join("");
    const edgesSvg = relationships.map((relationship) => {
      const from = pointFor(relationship.from.id);
      const to = pointFor(relationship.to.id);
      if (!from || !to) return "";
      return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="#5ed9c5" stroke-opacity=".45" stroke-width="${1 + Math.min(2, relationship.technologies.length * 0.25)}"/>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="720" viewBox="0 0 1000 600"><rect width="1000" height="600" fill="#0b1118"/>${edgesSvg}${nodesSvg}</svg>`;
    const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const svgUrl = URL.createObjectURL(svgBlob);
    if (format === "svg") {
      const anchor = document.createElement("a");
      anchor.href = svgUrl;
      anchor.download = "repository-universe.svg";
      anchor.click();
      URL.revokeObjectURL(svgUrl);
      setMapFeedback("SVG map exported.");
      return;
    }
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 2400;
      canvas.height = 1440;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(svgUrl);
        setMapFeedback("PNG export is unavailable in this browser.");
        return;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (!blob) {
          setMapFeedback("PNG export could not be created.");
          URL.revokeObjectURL(svgUrl);
          return;
        }
        const pngUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = pngUrl;
        anchor.download = "repository-universe.png";
        anchor.click();
        URL.revokeObjectURL(pngUrl);
        URL.revokeObjectURL(svgUrl);
        setMapFeedback("PNG map exported.");
      }, "image/png");
    };
    image.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      setMapFeedback("PNG export could not render the SVG map.");
    };
    image.src = svgUrl;
  };

  const startNodeDrag = (event: ReactPointerEvent<HTMLButtonElement>, project: PortfolioProject) => {
    const point = mapPoints.get(project.id);
    const graph = graphRef.current;
    if (event.button !== 0 || !point || !graph) return;
    event.preventDefault();
    event.stopPropagation();
    const state: DragState = {
      id: project.id,
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      x: point.x,
      y: point.y,
    };
    dragStateRef.current = state;
    setDraggingNodeId(project.id);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveNodeDrag = (event: ReactPointerEvent<HTMLButtonElement>, project: PortfolioProject) => {
    const state = dragStateRef.current;
    const graph = graphRef.current;
    const bounds = graph?.getBoundingClientRect();
    if (!state || state.id !== project.id || !bounds?.width || !bounds.height) return;
    const transform = graphTransformRef.current;
    const x = state.x + ((event.clientX - state.clientX) / transform.k / bounds.width) * 1000;
    const y = state.y + ((event.clientY - state.clientY) / transform.k / bounds.height) * 600;
    setPositionOverrides((current) => ({
      ...current,
      [project.id]: { x: Math.max(50, Math.min(950, x)), y: Math.max(35, Math.min(565, y)) },
    }));
  };

  const finishNodeDrag = (event: ReactPointerEvent<HTMLButtonElement>, project: PortfolioProject) => {
    const state = dragStateRef.current;
    if (!state || state.id !== project.id || state.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    setDraggingNodeId("");
  };

  return (
    <section
      className="repository-universe"
      id="repository-universe"
      aria-labelledby="repository-universe-title"
    >
      <header className="ru-header">
        <div className="ru-heading">
          <span className="ru-kicker"><GitBranch size={14} aria-hidden="true" /> SOURCE MAP / PUBLIC REPOSITORIES</span>
          <h2 id="repository-universe-title">Repository universe</h2>
      <p>Every node resolves to a public source. Filter by domain and maturity, search documented tools, then inspect the evidence.</p>
        </div>
        <div className="ru-count" aria-live="polite">
          <span className="ru-count__value">{filteredProjects.length.toString().padStart(2, "0")}</span>
          <span className="ru-count__label">projects in view</span>
        </div>
      </header>

      <div className="ru-controls">
        <div className="ru-control-row">
          <label className="ru-search">
            <Search size={16} aria-hidden="true" />
            <span className="ru-sr-only">Search projects, tools, and evidence</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder="Search projects, tools, or methods"
            />
            {query && (
              <button
                className="ru-search__clear"
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                Clear
              </button>
            )}
          </label>
          <label className="ru-maturity">
            <span>Project maturity</span>
            <select
              value={activeMaturity}
              onChange={(event) => setActiveMaturity(event.currentTarget.value)}
            >
              <option>All maturities</option>
              {maturities.map((maturity) => <option key={maturity}>{maturity}</option>)}
            </select>
          </label>
        </div>
        <div className="ru-filters" role="group" aria-label="Filter projects by category">
          {["All categories", ...categories].map((category) => (
            <button
              className={`ru-filter${activeCategory === category ? " is-active" : ""}`}
              type="button"
              key={category}
              aria-pressed={activeCategory === category}
              onClick={() => selectCategory(category)}
            >
              {category === activeCategory && <Check size={13} aria-hidden="true" />}
              {category}
            </button>
          ))}
        </div>
        <div className="ru-view-switch" role="group" aria-label="Choose repository relationship view">
          <button type="button" aria-pressed={relationshipView === "map"} onClick={() => setRelationshipView("map")}>
            <Waypoints size={14} aria-hidden="true" /> Relationship map
          </button>
          <button type="button" aria-pressed={relationshipView === "list"} onClick={() => setRelationshipView("list")}>
            Relationship list
          </button>
          <button type="button" aria-pressed={relationshipView === "lanes"} onClick={() => setRelationshipView("lanes")}>
            Category lanes
          </button>
        </div>
        {relationshipView === "map" && (
          <>
            <div className="ru-map-actions" role="group" aria-label="Repository map controls">
              <label className="ru-map-toggle">
                <input
                  type="checkbox"
                  checked={multiSelectMode}
                  onChange={(event) => {
                    setMultiSelectMode(event.currentTarget.checked);
                    if (!event.currentTarget.checked) setSelectedIds([]);
                  }}
                />
                Multi-select nodes
              </label>
              <label className="ru-map-toggle">
                <input
                  type="checkbox"
                  checked={connectedOnly}
                  onChange={(event) => setConnectedOnly(event.currentTarget.checked)}
                />
                Isolate connected projects
              </label>
              <button type="button" onClick={resetGraphView}>Reset layout and zoom</button>
              <button type="button" onClick={focusSelectedNode} disabled={!selectedProject}>Focus selected node</button>
              <button type="button" onClick={() => void downloadMap("svg")}>Export SVG</button>
              <button type="button" onClick={() => void downloadMap("png")}>Export PNG</button>
              <button type="button" onClick={() => void copyMapLink()}>Copy map link</button>
            </div>
            <div className="ru-path-controls">
              <span>SHORTEST DOCUMENTED PATH</span>
              <label>
                From
                <select value={pathStart} onChange={(event) => { setPathStart(event.currentTarget.value); setPathIds(null); }}>
                  {filteredProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>
              <label>
                To
                <select value={pathEnd} onChange={(event) => { setPathEnd(event.currentTarget.value); setPathIds(null); }}>
                  {filteredProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>
              <button type="button" onClick={calculateShortestPath} disabled={filteredProjects.length < 2}>Find path</button>
              <p role="status" aria-live="polite">{mapFeedback}</p>
            </div>
          </>
        )}
        <details className="ru-toolbox">
          <summary>Browse documented tools and methods <span>({technologies.length})</span></summary>
          <div className="ru-toolbox__tags" aria-label="Filter by a documented tool or method">
            {technologies.map((technology) => (
              <button
                key={technology}
                type="button"
                aria-pressed={query.toLocaleLowerCase() === technology.toLocaleLowerCase()}
                onClick={() => {
                  const turningOff = query.toLocaleLowerCase() === technology.toLocaleLowerCase();
                  setActiveCategory("All categories");
                  setActiveMaturity("All maturities");
                  onSelectPortfolioCategory?.("All work");
                  onSelectTechnology?.(turningOff ? "" : technology);
                  setQuery(turningOff ? "" : technology);
                }}
              >
                {technology}
              </button>
            ))}
          </div>
        </details>
      </div>

      <div className="ru-layout">
        <div className="ru-map" aria-label="Repository relationship explorer">
          {relationshipView === "map" ? (
            <div
              className="ru-graph"
              ref={graphRef}
              role="group"
              aria-label={`Relationship map with ${filteredProjects.length} projects and ${relationships.length} shared documented technology relationships`}
            >
              <div
                className="ru-graph__viewport"
                style={{
                  transform: `translate(${graphTransform.x}px, ${graphTransform.y}px) scale(${graphTransform.k})`,
                }}
              >
              <svg
                className="ru-graph__wires"
                viewBox="0 0 1000 600"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {relationships.map((relationship) => {
                  const from = mapPoints.get(relationship.from.id);
                  const to = mapPoints.get(relationship.to.id);
                  if (!from || !to) return null;
                  const isRelatedToSelection =
                    relationship.from.id === selectedProject?.id ||
                    relationship.to.id === selectedProject?.id ||
                    selectedIds.includes(relationship.from.id) ||
                    selectedIds.includes(relationship.to.id);
                  const isPathEdge = shortestPathEdges.has(
                    [relationship.from.id, relationship.to.id].sort().join("--"),
                  );
                  return (
                    <path
                      key={relationship.id}
                      data-map-edge
                      className={`ru-graph__edge${isRelatedToSelection ? " is-related" : ""}${isPathEdge ? " is-path" : ""}`}
                      pathLength="1"
                      d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                      style={{ strokeWidth: 1 + Math.min(2, relationship.technologies.length * 0.25) }}
                    >
                      <title>{`${relationship.from.name} and ${relationship.to.name} share ${relationship.technologies.length} documented technologies: ${relationship.technologies.join(", ")}`}</title>
                    </path>
                  );
                })}
              </svg>
              {filteredProjects.map((project) => {
                const point = mapPoints.get(project.id);
                if (!point) return null;
                const incidentCount = relationships.filter(
                  (relationship) => relationship.from.id === project.id || relationship.to.id === project.id,
                ).length;
                const isSelected = multiSelectMode
                  ? selectedIds.includes(project.id)
                  : selectedProject?.id === project.id;
                return (
                  <button
                    key={project.id}
                    ref={(element) => {
                      if (element) nodeRefs.current.set(project.id, element);
                      else nodeRefs.current.delete(project.id);
                    }}
                    data-map-node
                    data-project-id={project.id}
                    className={`ru-graph__node${isSelected ? " is-selected" : ""}${draggingNodeId === project.id ? " is-dragging" : ""}`}
                    style={{ left: `${point.x / 10}%`, top: `${point.y / 6}%`, touchAction: "none" }}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleProjectSelection(project)}
                    onKeyDown={(event) => {
                      const index = filteredProjects.findIndex((item) => item.id === project.id);
                      let nextIndex = index;
                      if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % filteredProjects.length;
                      else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index - 1 + filteredProjects.length) % filteredProjects.length;
                      else if (event.key === "Home") nextIndex = 0;
                      else if (event.key === "End") nextIndex = filteredProjects.length - 1;
                      else return;
                      event.preventDefault();
                      const next = filteredProjects[nextIndex];
                      if (next) {
                        selectProject(next);
                        nodeRefs.current.get(next.id)?.focus();
                      }
                    }}
                    onPointerDown={(event) => startNodeDrag(event, project)}
                    onPointerMove={(event) => moveNodeDrag(event, project)}
                    onPointerUp={(event) => finishNodeDrag(event, project)}
                    onPointerCancel={(event) => finishNodeDrag(event, project)}
                    onLostPointerCapture={(event) => finishNodeDrag(event, project)}
                  >
                    <span className="ru-graph__node-index">{String(projects.indexOf(project) + 1).padStart(2, "0")}</span>
                    <span className="ru-graph__node-copy">
                      <strong>{project.name}</strong>
                      <small>{incidentCount} {incidentCount === 1 ? "shared link" : "shared links"}</small>
                    </span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                    <span className="ru-sr-only">
                      {multiSelectMode ? "Toggle project selection." : "Select project details."} Drag to reposition.
                    </span>
                  </button>
                );
              })}
              </div>
              <p className="ru-graph__caption">
                Drag nodes. Drag empty space to pan; use the wheel to zoom. Lines connect shared case-study technologies; thicker lines mean more overlap.
              </p>
              {!relationships.length && (
                <p className="ru-graph__empty" role="status">
                  No shared documented technologies in this filtered view.
                </p>
              )}
            </div>
          ) : relationshipView === "list" ? (
            <div className="ru-relationship-list" aria-label="Shared documented technology relationships">
              <div className="ru-relationship-list__heading">
                <span>DOCUMENTED OVERLAP</span>
                <strong>{relationships.length} project pairs</strong>
              </div>
              {relationships.length ? (
                <ul>
                  {relationships.map((relationship) => (
                    <li key={relationship.id} className="ru-relationship">
                      <div className="ru-relationship__projects">
                        <button type="button" onClick={() => chooseRelationshipProject(relationship.from)}>
                          {relationship.from.name}
                        </button>
                        <span aria-hidden="true">↔</span>
                        <button type="button" onClick={() => chooseRelationshipProject(relationship.to)}>
                          {relationship.to.name}
                        </button>
                      </div>
                      <span className="ru-relationship__label">Shared case-study technologies</span>
                      <ul className="ru-relationship__technologies">
                        {relationship.technologies.map((technology) => <li key={technology}>{technology}</li>)}
                      </ul>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="ru-relationship-list__empty" role="status">
                  <strong>No shared documented technologies in this filtered view.</strong>
                  <p>Try a broader category or inspect the category lanes for individual project evidence.</p>
                </div>
              )}
            </div>
          ) : (
            <div className="ru-lanes">
          {groupedProjects.length ? (
            groupedProjects.map(([category, categoryProjects], groupIndex) => (
              <motion.section
                className="ru-lane"
                key={category}
                aria-labelledby={`ru-category-${groupIndex}`}
                initial={reducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: reducedMotion ? 0 : groupIndex * 0.035 }}
              >
                <div className="ru-lane__heading">
                  <span className="ru-lane__index">{String(groupIndex + 1).padStart(2, "0")}</span>
                  <h3 id={`ru-category-${groupIndex}`}>{category}</h3>
                  <span className="ru-lane__size">{String(categoryProjects.length).padStart(2, "0")} nodes</span>
                </div>
                <div className="ru-lane__nodes">
                  {categoryProjects.map((project) => {
                    const isSelected = selectedProject?.id === project.id;
                    return (
                      <button
                        className={`ru-node${isSelected ? " is-selected" : ""}`}
                        key={project.id}
                        type="button"
                        aria-pressed={isSelected}
                    onClick={() => selectProject(project)}
                      >
                        <span className="ru-node__orbit" aria-hidden="true">
                          <span className="ru-node__core" />
                        </span>
                        <span className="ru-node__text">
                          <span className="ru-node__name">{project.name}</span>
                          <span className="ru-node__repo">{project.repo}</span>
                          <span className="ru-node__meta">
                            {project.language ? `${project.language} · ` : ""}{project.maturity}
                          </span>
                        </span>
                        {project.featured && <span className="ru-node__featured">FEATURED</span>}
                        <ArrowUpRight className="ru-node__arrow" size={15} aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </motion.section>
            ))
          ) : (
            <div className="ru-empty" role="status">
              <span className="ru-empty__mark" aria-hidden="true">∅</span>
              <h3>No matching repositories</h3>
              <p>Try another category or a broader search term.</p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory("All categories");
                  setActiveMaturity("All maturities");
                  setQuery("");
                }}
              >
                Reset filters
              </button>
            </div>
          )}
            </div>
          )}
        </div>

        <aside className="ru-detail" id="repository-universe-details" aria-label="Selected repository details" aria-live="polite">
          {selectedProject ? (
            <>
              <div className="ru-detail__topline">
                <span>SELECTED SOURCE</span>
                <span className="ru-detail__status"><span /> PUBLIC REPOSITORY</span>
              </div>
              <p className="ru-detail__category">{selectedProject.category}</p>
              <h3>{selectedProject.name}</h3>
              <p className="ru-detail__summary">{selectedProject.summary}</p>
              <div className="ru-detail__maturity">
                <span>Project maturity</span>
                <strong>{selectedProject.maturity}</strong>
                {selectedProject.featured && <span className="ru-detail__featured">SELECTED WORK</span>}
              </div>
              <div className="ru-detail__evidence">
                <span className="ru-detail__label">Documented stack and methods</span>
                <ul className="ru-detail__tags">
                  {(caseStudies[selectedProject.id]?.technologies ?? [
                    selectedProject.language,
                  ].filter((value): value is string => Boolean(value))).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="ru-detail__evidence">
                <span className="ru-detail__label">Shared documented technologies</span>
                {selectedRelationships.length ? (
                  <ul className="ru-related-projects">
                    {selectedRelationships.map((relationship) => {
                      const relatedProject =
                        relationship.from.id === selectedProject.id
                          ? relationship.to
                          : relationship.from;
                      return (
                        <li key={relationship.id}>
                          <button
                            type="button"
                            onClick={() => chooseRelationshipProject(relatedProject)}
                          >
                            <strong>{relatedProject.name}</strong>
                            <span>{relationship.technologies.join(" · ")}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="ru-detail__no-relations">
                    No shared case-study technologies in the current filtered view.
                  </p>
                )}
              </div>
              <div className="ru-detail__evidence">
                <span className="ru-detail__label">Evidence summary</span>
                <p>{selectedProject.evidence}</p>
              </div>
              <div className="ru-detail__source">
                <span className="ru-detail__label">Repository URL</span>
                <a href={selectedProject.url} target="_blank" rel="noreferrer">
                  <span>{selectedProject.repo}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </div>
              <button
                className="ru-detail__open"
                type="button"
                onClick={() => onOpenProject(selectedProject)}
              >
                Open technical case study
                <ArrowUpRight size={16} aria-hidden="true" />
              </button>
              <a className="ru-detail__page" href={projectPageUrl(selectedProject.id)}>
                Open crawlable project page <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </>
          ) : (
            <p className="ru-detail__placeholder">Select a repository node to inspect its source and evidence.</p>
          )}
          <div className="ru-detail__foot">
            <span>RELATIONSHIP KEY</span>
            <span><i aria-hidden="true" /> Category, maturity, language, and documented methods</span>
          </div>
        </aside>
      </div>
    </section>
  );
}
