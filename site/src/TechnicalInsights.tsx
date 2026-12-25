import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight, BookOpenCheck, ExternalLink } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { caseStudies } from "./data/caseStudies";
import type { PortfolioProject } from "./types";
import "./TechnicalInsights.css";

type TechnicalInsightsProps = {
  projects: PortfolioProject[];
  onOpenProject: (project: PortfolioProject) => void;
};

export default function TechnicalInsights({
  projects,
  onOpenProject,
}: TechnicalInsightsProps) {
  const [category, setCategory] = useState("All domains");
  const reduced = useReducedMotion();
  const categories = useMemo(
    () => ["All domains", ...new Set(projects.filter((project) => caseStudies[project.id]).map((project) => project.category))],
    [projects],
  );
  const insights = useMemo(
    () =>
      projects
        .filter((project) => caseStudies[project.id])
        .filter((project) => category === "All domains" || project.category === category)
        .map((project) => ({ project, detail: caseStudies[project.id] })),
    [category, projects],
  );

  return (
    <section className="technical-insights section-wrap" id="insights" aria-labelledby="technical-insights-title">
      <div className="section-heading">
        <div>
          <p className="eyebrow">EVIDENCE-LINKED TECHNICAL INSIGHTS</p>
          <h2 id="technical-insights-title">The decision is the work.</h2>
        </div>
        <p className="section-aside">
          Engineering choices paired with the repository evidence behind them. Open each source before drawing a conclusion.
        </p>
      </div>

      <div className="ti-toolbar">
        <div className="ti-filters" role="group" aria-label="Filter technical insights by domain">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>
        <p role="status" aria-live="polite">{insights.length} documented insight sets</p>
      </div>

      <div className="ti-list">
        {insights.map(({ project, detail }, index) => (
          <motion.article
            className="ti-card"
            key={project.id}
            initial={reduced ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: reduced ? 0 : 0.34, delay: reduced ? 0 : Math.min(index % 4, 3) * 0.035 }}
            style={{ "--ti-accent": project.color } as CSSProperties}
          >
            <div className="ti-card__index" aria-hidden="true">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <BookOpenCheck size={17} />
            </div>
            <div className="ti-card__main">
              <div className="ti-card__heading">
                <div>
                  <span className="ti-card__category">{project.category}</span>
                  <h3>{project.name}</h3>
                </div>
                <span className="ti-card__maturity">{project.maturity}</span>
              </div>
              <p className="ti-card__scope">{project.scope}</p>
              <div className="ti-card__columns">
                <section aria-label={`Engineering decisions for ${project.name}`}>
                  <h4>Decision</h4>
                  <ul>{detail.decisions.map((decision) => <li key={decision}>{decision}</li>)}</ul>
                </section>
                <section aria-label={`Evidence for ${project.name}`}>
                  <h4>Evidence to inspect</h4>
                  <ul>{detail.evidence.map((evidence) => <li key={evidence}>{evidence}</li>)}</ul>
                </section>
              </div>
              <div className="ti-card__sources">
                {detail.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${link.label} for ${project.name} technical insight`}
                  >
                    {link.label}<ArrowUpRight size={13} aria-hidden="true" />
                  </a>
                ))}
                <button type="button" onClick={() => onOpenProject(project)}>
                  Open case study<ExternalLink size={13} aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.article>
        ))}
      </div>
    </section>
  );
}
