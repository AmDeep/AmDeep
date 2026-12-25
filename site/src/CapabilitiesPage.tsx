import profileData from "./data/profile.json";
import { caseStudies } from "./data/caseStudies";
import { portfolioSiteUrl, projectPageUrl } from "./siteConfig";
import type { PortfolioData, PortfolioProject } from "./types";
import { ArrowLeft, ArrowUpRight, Braces, ExternalLink } from "lucide-react";
import "./CapabilitiesPage.css";

const data = profileData as PortfolioData;

function groupProjects(projects: PortfolioProject[]) {
  const groups = new Map<string, PortfolioProject[]>();
  for (const project of projects) {
    groups.set(project.category, [...(groups.get(project.category) ?? []), project]);
  }
  return [...groups.entries()];
}

export default function CapabilitiesPage({
  dataset = data,
}: {
  dataset?: PortfolioData;
}) {
  const groups = groupProjects(dataset.projects);
  const canonical = new URL("capabilities/", portfolioSiteUrl).toString();

  return (
    <div className="capabilities-page">
      <title>Capabilities — Amardeep Singh | Engineering Portfolio</title>
      <meta
        name="description"
        content="Source-linked engineering capabilities across applied AI, software systems, research, data engineering, and robotics."
      />
      <meta property="og:title" content="Engineering capabilities — Amardeep Singh" />
      <meta
        property="og:description"
        content="Explore capabilities through documented projects, evidence, maturity, and public source repositories."
      />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={new URL("og-card.png", portfolioSiteUrl).toString()} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content="Engineering capabilities — Amardeep Singh" />
      <meta
        name="twitter:description"
        content="Explore capabilities through documented projects, evidence, maturity, and public source repositories."
      />
      <link rel="canonical" href={canonical} />

      <header className="cap-header">
        <a className="cap-back" href={import.meta.env.BASE_URL}>
          <ArrowLeft size={15} aria-hidden="true" /> Portfolio overview
        </a>
        <a className="cap-mark" href={import.meta.env.BASE_URL} aria-label="Amardeep Singh portfolio home">
          A<span>.</span>
        </a>
      </header>

      <main>
        <section className="cap-hero" aria-labelledby="cap-title">
          <div className="cap-hero__eyebrow">
            <Braces size={14} aria-hidden="true" /> SOURCE-GROUNDED CAPABILITIES
          </div>
          <h1 id="cap-title">A capability is only as useful as its evidence.</h1>
          <p>
            An index of documented engineering work across applied AI, software systems,
            research, data engineering, and robotics. Every entry points to a public repository;
            maturity and scope stay attached to the work.
          </p>
          <div className="cap-hero__facts" aria-label="Portfolio scope">
            <span><strong>{dataset.projects.length}</strong> curated projects</span>
            <span><strong>{groups.length}</strong> documented domains</span>
            <span>{dataset.source}</span>
          </div>
        </section>

        <nav className="cap-index" aria-label="Capability domains">
          <span>JUMP TO DOMAIN</span>
          {groups.map(([category], index) => (
            <a key={category} href={`#cap-domain-${index}`}>{category}</a>
          ))}
        </nav>

        <div className="cap-domains">
          {groups.map(([category, projects], groupIndex) => (
            <section
              key={category}
              className="cap-domain"
              id={`cap-domain-${groupIndex}`}
              aria-labelledby={`cap-domain-title-${groupIndex}`}
            >
              <header className="cap-domain__head">
                <span>{String(groupIndex + 1).padStart(2, "0")}</span>
                <div>
                  <p>CAPABILITY DOMAIN</p>
                  <h2 id={`cap-domain-title-${groupIndex}`}>{category}</h2>
                </div>
                <small>{projects.length} {projects.length === 1 ? "project" : "projects"}</small>
              </header>
              <div className="cap-projects">
                {projects.map((project) => {
                  const detail = caseStudies[project.id];
                  const technologies = detail?.technologies ?? (project.language ? [project.language] : []);
                  return (
                    <article className="cap-project" key={project.id}>
                      <div className="cap-project__top">
                        <span className="cap-project__maturity">{project.maturity}</span>
                        {project.featured && <span className="cap-project__selected">SELECTED WORK</span>}
                      </div>
                      <h3>{project.name}</h3>
                      <p className="cap-project__scope">{project.scope}</p>
                      <p className="cap-project__summary">{project.summary}</p>
                      <div className="cap-project__proof">
                        <span>DOCUMENTED EVIDENCE</span>
                        <p>{project.evidence}</p>
                      </div>
                      {technologies.length > 0 && (
                        <ul className="cap-project__tags" aria-label={`Documented tools and methods for ${project.name}`}>
                          {technologies.map((technology) => <li key={technology}>{technology}</li>)}
                        </ul>
                      )}
                      {detail?.boundary && (
                        <p className="cap-project__boundary"><strong>Scope note</strong> {detail.boundary}</p>
                      )}
                      <div className="cap-project__links">
                        <a href={project.url} target="_blank" rel="noreferrer">
                          Repository <ExternalLink size={13} aria-hidden="true" />
                        </a>
                        <a href={projectPageUrl(project.id)}>
                          Case study <ArrowUpRight size={13} aria-hidden="true" />
                        </a>
                        {detail?.links[0] && (
                          <a href={detail.links[0].href} target="_blank" rel="noreferrer">
                            {detail.links[0].label} <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>

      <footer className="cap-footer">
        <p>Scope and evidence are transcribed from the portfolio project dataset and linked repositories.</p>
        <a href={import.meta.env.BASE_URL}>Return to portfolio <ArrowUpRight size={14} aria-hidden="true" /></a>
      </footer>
    </div>
  );
}
