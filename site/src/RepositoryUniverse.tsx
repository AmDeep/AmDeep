import { useEffect, useMemo, useRef, useState } from "react";
import type { PortfolioProject } from "./types";
import { ArrowUpRight, Check, ExternalLink, GitBranch, Search, Waypoints } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { caseStudies } from "./data/caseStudies";
import { projectPageUrl } from "./siteConfig";
import "./RepositoryUniverse.css";

type RepositoryUniverseProps = {
  projects: PortfolioProject[];
  onOpenProject: (project: PortfolioProject) => void;
};

type Relationship = {
  id: string;
  from: PortfolioProject;
  to: PortfolioProject;
  technologies: string[];
};

type MapPoint = {
  x: number;
  y: number;
};

export default function RepositoryUniverse({
  projects,
  onOpenProject,
}: RepositoryUniverseProps) {
  const [activeCategory, setActiveCategory] = useState("All categories");
  const [activeMaturity, setActiveMaturity] = useState("All maturities");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "");
  const [relationshipView, setRelationshipView] = useState<"map" | "list" | "lanes">("map");
  const reducedMotion = useReducedMotion();
  const graphRef = useRef<HTMLDivElement>(null);

  const categories = useMemo(
    () => [...new Set(projects.map((project) => project.category))],
    [projects],
  );
  const maturities = useMemo(
    () => [...new Set(projects.map((project) => project.maturity))].sort(),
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
  const filteredProjects = useMemo(() => {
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

  const selectedProject =
    filteredProjects.find((project) => project.id === selectedId) ?? filteredProjects[0];

  const selectProject = (project: PortfolioProject) => setSelectedId(project.id);

  const groupedProjects = useMemo(() => {
    const groups = new Map<string, PortfolioProject[]>();
    for (const project of filteredProjects) {
      const group = groups.get(project.category) ?? [];
      group.push(project);
      groups.set(project.category, group);
    }
    return [...groups.entries()];
  }, [filteredProjects]);

  const relationships = useMemo<Relationship[]>(() => {
    const documentedById = new Map(
      projects.map((project): [string, Set<string>] => [
        project.id,
        new Set(caseStudies[project.id]?.technologies ?? []),
      ]),
    );
    const pairs: Relationship[] = [];
    for (let fromIndex = 0; fromIndex < filteredProjects.length; fromIndex += 1) {
      for (let toIndex = fromIndex + 1; toIndex < filteredProjects.length; toIndex += 1) {
        const from = filteredProjects[fromIndex];
        const to = filteredProjects[toIndex];
        const fromTechnologies = documentedById.get(from.id) ?? new Set<string>();
        const toTechnologies = documentedById.get(to.id) ?? new Set<string>();
        const shared = [...fromTechnologies]
          .filter((technology) => toTechnologies.has(technology))
          .sort((left, right) => left.localeCompare(right));
        if (shared.length) {
          pairs.push({
            id: `${from.id}--${to.id}`,
            from,
            to,
            technologies: shared,
          });
        }
      }
    }
    return pairs;
  }, [filteredProjects, projects]);
  const selectedRelationships = relationships.filter(
    (relationship) =>
      relationship.from.id === selectedProject?.id ||
      relationship.to.id === selectedProject?.id,
  );

  const mapPoints = useMemo(() => {
    const points = new Map<string, MapPoint>();
    filteredProjects.forEach((project, index) => {
      const angle = (Math.PI * 2 * index) / Math.max(filteredProjects.length, 1) - Math.PI / 2;
      points.set(project.id, {
        x: 500 + Math.cos(angle) * 330,
        y: 300 + Math.sin(angle) * 220,
      });
    });
    return points;
  }, [filteredProjects]);

  useEffect(() => {
    if (
      relationshipView !== "map" ||
      reducedMotion ||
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
          gsap.fromTo(
            graph.querySelectorAll<SVGPathElement>("[data-map-edge]"),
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
          gsap.fromTo(
            graph.querySelectorAll<HTMLElement>("[data-map-node]"),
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
  }, [relationshipView, reducedMotion, filteredProjects, relationships]);

  const chooseRelationshipProject = (project: PortfolioProject) => {
    setSelectedId(project.id);
    document.getElementById("repository-universe-details")?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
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
              onClick={() => setActiveCategory(category)}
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
        <details className="ru-toolbox">
          <summary>Browse documented tools and methods <span>({technologies.length})</span></summary>
          <div className="ru-toolbox__tags" aria-label="Filter by a documented tool or method">
            {technologies.map((technology) => (
              <button
                key={technology}
                type="button"
                aria-pressed={query.toLocaleLowerCase() === technology.toLocaleLowerCase()}
                onClick={() => {
                  setActiveCategory("All categories");
                  setActiveMaturity("All maturities");
                  setQuery((current) =>
                    current.toLocaleLowerCase() === technology.toLocaleLowerCase() ? "" : technology,
                  );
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
                    relationship.to.id === selectedProject?.id;
                  return (
                    <path
                      key={relationship.id}
                      data-map-edge
                      className={`ru-graph__edge${isRelatedToSelection ? " is-related" : ""}`}
                      pathLength="1"
                      d={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                    >
                      <title>{`${relationship.from.name} and ${relationship.to.name} share ${relationship.technologies.join(", ")}`}</title>
                    </path>
                  );
                })}
              </svg>
              <div className="ru-graph__core" aria-hidden="true">
                <span>SHARED</span>
                <strong>documented<br />technology</strong>
                <small>{relationships.length} links</small>
              </div>
              {filteredProjects.map((project) => {
                const point = mapPoints.get(project.id);
                if (!point) return null;
                const incidentCount = relationships.filter(
                  (relationship) => relationship.from.id === project.id || relationship.to.id === project.id,
                ).length;
                const isSelected = selectedProject?.id === project.id;
                return (
                  <button
                    key={project.id}
                    data-map-node
                    className={`ru-graph__node${isSelected ? " is-selected" : ""}`}
                    style={{ left: `${point.x / 10}%`, top: `${point.y / 6}%` }}
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${project.name}, ${incidentCount} shared documented technology relationships. Select project details.`}
                    onClick={() => chooseRelationshipProject(project)}
                  >
                    <span className="ru-graph__node-index">{String(projects.indexOf(project) + 1).padStart(2, "0")}</span>
                    <span className="ru-graph__node-copy">
                      <strong>{project.name}</strong>
                      <small>{incidentCount} {incidentCount === 1 ? "shared link" : "shared links"}</small>
                    </span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </button>
                );
              })}
              <p className="ru-graph__caption">
                Lines connect projects only when their case studies document a shared technology.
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
                        aria-label={`${project.name}, ${project.category}, ${project.maturity}${project.featured ? ", selected project" : ""}. Select project details.`}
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
                            aria-label={`Select ${relatedProject.name}, connected by ${relationship.technologies.join(", ")}`}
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
