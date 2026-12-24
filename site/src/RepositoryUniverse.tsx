import { useMemo, useState } from "react";
import type { PortfolioProject } from "./types";
import { ArrowUpRight, Check, ExternalLink, GitBranch, Search } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { caseStudies } from "./data/caseStudies";
import { projectPageUrl } from "./siteConfig";
import "./RepositoryUniverse.css";

type RepositoryUniverseProps = {
  projects: PortfolioProject[];
  onOpenProject: (project: PortfolioProject) => void;
};

export default function RepositoryUniverse({
  projects,
  onOpenProject,
}: RepositoryUniverseProps) {
  const [activeCategory, setActiveCategory] = useState("All categories");
  const [activeMaturity, setActiveMaturity] = useState("All maturities");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "");
  const reducedMotion = useReducedMotion();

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
        <div className="ru-map" aria-label="Projects grouped by their portfolio category">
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

        <aside className="ru-detail" aria-label="Selected repository details" aria-live="polite">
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
