import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import React, { useState } from "react";
import dataset from "./data/profile.json";
import { caseStudies } from "./data/caseStudies";
import type { PortfolioData } from "./types";
import { RecruiterTour } from "./portfolio-v2/RecruiterTour";
import { MotionPreferences } from "./portfolio-v2/MotionPreferences";
import { RAGWorkbench } from "./RAGWorkbench";
import { AgentSimulator } from "./AgentSimulator";
import RepositoryUniverse from "./RepositoryUniverse";

vi.mock("motion/react", () => {
  const components = new Map<string, React.ComponentType<Record<string, unknown>>>();
  const motion = new Proxy({}, {
    get: (_target, tag: string) => {
      if (!components.has(tag)) {
        components.set(
          tag,
          React.forwardRef<HTMLElement, Record<string, unknown>>((props, ref) => {
            const {
              initial: _initial,
              animate: _animate,
              whileInView: _whileInView,
              whileTap: _whileTap,
              transition: _transition,
              layoutId: _layoutId,
              viewport: _viewport,
              children,
              ...htmlProps
            } = props;
            return React.createElement(tag, { ...htmlProps, ref }, children as React.ReactNode);
          }),
        );
      }
      return components.get(tag);
    },
  });
  return { motion, useReducedMotion: () => true };
});

vi.mock("./ArchitectureFlow", () => {
  const MockArchitectureFlow = ({ kind }: { kind: string }) => <div role="group" aria-label={`${kind} architecture flow`} />;
  return {
    default: MockArchitectureFlow,
    ArchitectureFlow: MockArchitectureFlow,
  };
});

const portfolio = dataset as PortfolioData;

function MotionPreferencesHarness() {
  const [playing, setPlaying] = useState(true);
  const [ambientIntensity, setAmbientIntensity] = useState(65);
  const [parallaxEnabled, setParallaxEnabled] = useState(true);
  const [resetCount, setResetCount] = useState(0);
  return (
    <div>
      <MotionPreferences
        playing={playing}
        onPlayingChange={setPlaying}
        ambientIntensity={ambientIntensity}
        onAmbientIntensityChange={setAmbientIntensity}
        parallaxEnabled={parallaxEnabled}
        onParallaxEnabledChange={setParallaxEnabled}
        reducedMotion={false}
        onResetVisualizations={() => setResetCount((count) => count + 1)}
      />
      <output aria-label="Reset count">{resetCount}</output>
    </div>
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("portfolio interactive modules", () => {
  it("offers recruiter paths and advances through source-backed project steps", () => {
    render(<RecruiterTour projects={portfolio.projects} caseStudies={caseStudies} />);
    fireEvent.click(screen.getByTestId("button-tour-path-applied-ai"));
    expect(screen.getByText("Project 1 of 4")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "RAG Systems Labs" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next project" }));
    expect(screen.getByRole("heading", { name: "Agent Systems Labs" })).toBeInTheDocument();
    expect(screen.getByTestId("button-open-demo-agent-systems")).toBeInTheDocument();
  });

  it("updates ambient, parallax, intensity, and reset controls", () => {
    render(<MotionPreferencesHarness />);
    fireEvent.click(screen.getByRole("switch", { name: "Pause ambient motion" }));
    expect(screen.getByRole("switch", { name: "Play ambient motion" })).not.toBeChecked();
    fireEvent.change(screen.getByRole("slider", { name: "Ambient intensity percentage" }), {
      target: { value: "35" },
    });
    expect(screen.getByText("35%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Enable pointer parallax" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset visualizations" }));
    expect(screen.getByLabelText("Reset count")).toHaveTextContent("1");
  });

  it("changes local retrieval settings and exposes a source preview", () => {
    render(<RAGWorkbench />);
    const initial = screen.getByLabelText("Ask the local project corpus") as HTMLInputElement;
    expect(initial.value).toMatch(/authorization/i);
    fireEvent.change(initial, { target: { value: "robotics joint limits and physical boundaries" } });
    expect(screen.getByRole("heading", { name: "Answer from selected local context" })).toBeInTheDocument();
    expect(screen.getByText("Cited passages")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Preview source" })[0]);
    expect(screen.getByText("Fixture passage preview")).toBeInTheDocument();
  });

  it("blocks tool execution before permission and can replay failures", () => {
    render(<AgentSimulator />);
    fireEvent.click(screen.getByRole("button", { name: "Run all" }));
    expect(screen.getByText("Select tool contract")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Permission granted"));
    fireEvent.click(screen.getByRole("button", { name: "Run all" }));
    expect(screen.getByText("Authorization denied")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Permission granted"));
    fireEvent.click(screen.getByLabelText("Inject one transient failure"));
    fireEvent.change(screen.getByRole("slider", { name: /Retry limit/ }), { target: { value: "0" } });
    fireEvent.click(screen.getByRole("button", { name: "Run all" }));
    expect(screen.getByText("Simulated transient failure")).toBeInTheDocument();
    expect(screen.getByText("Retry budget exhausted")).toBeInTheDocument();
  });

  it("supports repository search, map selection, and connected-only isolation", () => {
    render(<RepositoryUniverse projects={portfolio.projects} onOpenProject={() => {}} />);
    const graph = screen.getByRole("group", { name: /Relationship map with/ });
    const nodes = within(graph).getAllByRole("button");
    fireEvent.click(nodes[1]);
    expect(nodes[1]).toHaveAttribute("aria-pressed", "true");
    expect(nodes[0]).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("checkbox", { name: "Isolate connected projects" }));
    expect(screen.getByRole("heading", { name: "Repository universe" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Relationship list" }));
    expect(screen.getByText("DOCUMENTED OVERLAP")).toBeInTheDocument();
  });
});
