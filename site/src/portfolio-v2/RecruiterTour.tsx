import { useMemo, useState } from "react";
import type { CaseStudy } from "../data/caseStudies";
import type { PortfolioProject } from "../types";
import "./portfolio-v2.css";

export type RecruiterPathId = "applied-ai" | "robotics" | "software-data";

interface RecruiterPath {
  id: RecruiterPathId;
  title: string;
  description: string;
  projectIds: readonly string[];
}

const RECRUITER_PATHS: readonly RecruiterPath[] = [
  {
    id: "applied-ai",
    title: "Applied AI & AI Systems",
    description: "Retrieval, agent reliability, inference, and evaluation",
    projectIds: ["retrieval-labs", "agent-systems", "inference-portfolio", "eeg-analysis"],
  },
  {
    id: "robotics",
    title: "Robotics & Physical AI",
    description: "Bounded control, replay, sensing, and operational signals",
    projectIds: ["ros2-navigation", "manipulation-gateway", "edge-vision", "fleet-telemetry"],
  },
  {
    id: "software-data",
    title: "Software, Data & Product Engineering",
    description: "Product architecture, inference, retrieval, and fleet observability",
    projectIds: ["interactive-portfolio", "inference-portfolio", "retrieval-labs", "fleet-telemetry"],
  },
];

const demoByProject: Record<string, "rag" | "agents" | "evaluation" | "eeg" | "robotics"> = {
  "retrieval-labs": "rag",
  "agent-systems": "agents",
  "inference-portfolio": "evaluation",
  "eeg-analysis": "eeg",
  "ros2-navigation": "robotics",
  "manipulation-gateway": "robotics",
  "edge-vision": "robotics",
  "fleet-telemetry": "robotics",
  "interactive-portfolio": "rag",
  "edge-imu": "eeg",
};

/**
 * Props: provide the actual portfolio project records and the source-backed case
 * study map. `contactHref` may point to the portfolio's preferred direct contact
 * endpoint. `onOpenProject` is optional and lets a host open its own detail view;
 * the project's source and case-study evidence links remain visible regardless.
 */
export interface RecruiterTourProps {
  projects: readonly PortfolioProject[];
  caseStudies: Readonly<Record<string, CaseStudy>>;
  contactHref?: string;
  onOpenProject?: (project: PortfolioProject) => void;
}

export function RecruiterTour({
  projects,
  caseStudies,
  contactHref = "mailto:amardeeps5201@gmail.com",
  onOpenProject,
}: RecruiterTourProps) {
  const [activePathId, setActivePathId] = useState<RecruiterPathId | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const projectsById = useMemo(
    () => new Map(projects.map((project) => [project.id, project])),
    [projects],
  );
  const activePath = RECRUITER_PATHS.find((path) => path.id === activePathId) ?? null;
  const pathProjects = activePath
    ? activePath.projectIds
        .map((id) => projectsById.get(id))
        .filter((project): project is PortfolioProject => Boolean(project))
    : [];
  const currentProject = pathProjects[stepIndex];
  const caseStudy = currentProject ? caseStudies[currentProject.id] : undefined;

  const choosePath = (pathId: RecruiterPathId) => {
    setActivePathId(pathId);
    setStepIndex(0);
  };

  const exitTour = () => {
    setActivePathId(null);
    setStepIndex(0);
  };

  return (
    <section className="portfolio-v2 pv2-tour" aria-labelledby="pv2-tour-title">
      <header className="pv2-tour__header">
        <div>
          <p className="pv2-kicker">Evidence-led walkthrough</p>
          <h2 className="pv2-tour__title" id="pv2-tour-title">Choose a path through the work</h2>
        </div>
        {activePath && (
          <button className="pv2-tour__exit" type="button" onClick={exitTour} data-testid="button-exit-tour">
            Exit tour
          </button>
        )}
      </header>

      {!activePath ? (
        <>
          <p className="pv2-tour__intro">
            A short, self-paced route through projects with inspectable repositories, implementation notes, and
            evidence links. Nothing moves until you choose a path.
          </p>
          <div className="pv2-tour__paths" role="group" aria-label="Select a recruiter tour path">
            {RECRUITER_PATHS.map((path) => (
              <button
                className="pv2-tour__path"
                type="button"
                key={path.id}
                aria-pressed={activePathId === path.id}
                onClick={() => choosePath(path.id)}
                data-testid={`button-tour-path-${path.id}`}
              >
                <strong>{path.title}</strong>
                <span>{path.description}</span>
              </button>
            ))}
          </div>
          <div className="pv2-tour__links">
            <a className="pv2-tour__contact" href={contactHref} data-testid="link-tour-contact">
              Contact Amardeep
            </a>
          </div>
        </>
      ) : (
        <>
          <div className="pv2-tour__progress" aria-label={`Progress through ${activePath.title}`}>
            <div className="pv2-tour__progress-copy">
              <span>{activePath.title}</span>
              <span aria-live="polite" aria-atomic="true">
                {pathProjects.length ? `Project ${stepIndex + 1} of ${pathProjects.length}` : "No projects available"}
              </span>
            </div>
            <div
              className="pv2-tour__track"
              role="progressbar"
              aria-label="Tour progress"
              aria-valuemin={0}
              aria-valuemax={pathProjects.length || 1}
              aria-valuenow={pathProjects.length ? stepIndex + 1 : 0}
            >
              <span style={{ width: `${pathProjects.length ? ((stepIndex + 1) / pathProjects.length) * 100 : 0}%` }} />
            </div>
          </div>

          {currentProject ? (
            <article className="pv2-tour__project" aria-live="polite" data-testid={`tour-project-${currentProject.id}`}>
              <div className="pv2-tour__meta">
                <span className="pv2-tour__tag">{currentProject.category}</span>
                <span className="pv2-tour__tag">{currentProject.maturity}</span>
                {currentProject.language && <span className="pv2-tour__tag">{currentProject.language}</span>}
              </div>
              <h3>{currentProject.name}</h3>
              <p>{currentProject.summary}</p>
              {caseStudy && (
                <p className="pv2-tour__evidence">
                  <strong>Case-study challenge:</strong> {caseStudy.challenge}
                </p>
              )}
              <p className="pv2-tour__evidence">
                <strong>Evidence in the project record:</strong> {currentProject.evidence}
              </p>
              {caseStudy && caseStudy.evidence.length > 0 && (
                <p className="pv2-tour__evidence">
                  <strong>Documented evidence:</strong> {caseStudy.evidence.join(" ")}
                </p>
              )}
              {caseStudy && (
                <div className="pv2-tour__links" aria-label="Case-study source links">
                  {caseStudy.links.map((link) => (
                    <a
                      className="pv2-tour__link"
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${link.label} for ${currentProject.name} recruiter tour`}
                      key={`${currentProject.id}-${link.href}`}
                      data-testid={`link-case-study-${currentProject.id}`}
                    >
                      {link.label}
                    </a>
                  ))}
                </div>
              )}
              <div className="pv2-tour__links" aria-label="Project source">
                <a
                  className="pv2-tour__link"
                  href={currentProject.url}
                  target="_blank"
                  rel="noreferrer"
                  data-testid={`link-repository-${currentProject.id}`}
                >
                  Inspect source repository
                </a>
                {onOpenProject && (
                  <button
                    className="pv2-tour__link"
                    type="button"
                    onClick={() => onOpenProject(currentProject)}
                    data-testid={`button-open-project-${currentProject.id}`}
                  >
                    Open project details
                  </button>
                )}
                {demoByProject[currentProject.id] && (
                  <button
                    className="pv2-tour__link"
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(
                        new CustomEvent("amdeep:select-lab", {
                          detail: demoByProject[currentProject.id],
                        }),
                      );
                      document.getElementById("labs")?.scrollIntoView({
                        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                        block: "start",
                      });
                    }}
                    data-testid={`button-open-demo-${currentProject.id}`}
                  >
                    Open related interactive lab
                  </button>
                )}
              </div>
            </article>
          ) : (
            <div className="pv2-tour__empty" role="status">
              No matching project records were provided for this path. Add the relevant portfolio records to make
              this walkthrough available; no project claims are generated here.
            </div>
          )}

          <footer className="pv2-tour__footer">
            <div className="pv2-tour__controls" aria-label="Tour navigation">
              <button
                className="pv2-tour__step"
                type="button"
                onClick={() => setStepIndex((index) => Math.max(0, index - 1))}
                disabled={stepIndex <= 0 || pathProjects.length === 0}
                aria-label="Previous project"
                data-testid="button-tour-previous"
              >
                Previous
              </button>
              <button
                className="pv2-tour__step"
                type="button"
                onClick={() => setStepIndex((index) => Math.min(pathProjects.length - 1, index + 1))}
                disabled={stepIndex >= pathProjects.length - 1 || pathProjects.length === 0}
                aria-label="Next project"
                data-testid="button-tour-next"
              >
                Next
              </button>
            </div>
            <a className="pv2-tour__contact" href={contactHref} data-testid="link-tour-contact-active">
              Contact Amardeep
            </a>
          </footer>
        </>
      )}
    </section>
  );
}
