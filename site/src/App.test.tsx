import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import dataset from "./data/profile.json";
import type { PortfolioData } from "./types";

vi.mock("motion/react", async () => {
  const React = await import("react");
  const cache = new Map<string, React.ComponentType<Record<string, unknown>>>();
  const motion = new Proxy({}, {
    get: (_target, elementName: string) => {
      if (!cache.has(elementName)) {
        cache.set(
          elementName,
          React.forwardRef<HTMLElement, Record<string, unknown>>((props, ref) => {
            const {
              initial: _initial,
              animate: _animate,
              exit: _exit,
              whileInView: _whileInView,
              whileTap: _whileTap,
              viewport: _viewport,
              transition: _transition,
              layout: _layout,
              layoutId: _layoutId,
              children,
              ...htmlProps
            } = props;
            return React.createElement(elementName, { ...htmlProps, ref }, children as React.ReactNode);
          }),
        );
      }
      return cache.get(elementName);
    },
  });

  return {
    motion,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    MotionConfig: ({ children }: { children: React.ReactNode }) => children,
    useReducedMotion: () => true,
    useScroll: () => ({ scrollYProgress: 0 }),
    useSpring: () => ({ set: () => {} }),
  };
});

vi.mock("./ActivityCharts", () => {
  return {
    default: () => (
      <div>
        <p>One point per repository—not commit volume.</p>
      </div>
    ),
  };
});

vi.mock("./RoboticsScene3D", async () => {
  const React = await import("react");
  return {
    default: ({ baseYaw, shoulderAngle, elbowAngle }: {
      baseYaw: number;
      shoulderAngle: number;
      elbowAngle: number;
    }) =>
      React.createElement("div", {
        "data-testid": "robotics-scene-3d",
        role: "img",
        "aria-label": `3D model ${baseYaw} ${shoulderAngle} ${elbowAngle}`,
      }),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("portfolio dashboard", () => {
  it("shows the generated snapshot and scopes its metrics", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    const snapshot = (dataset as PortfolioData).snapshot;
    expect(
      screen.getByRole("article", {
        name: new RegExp(`Original public repos: ${snapshot.originalPublicRepositories}`),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("article", {
        name: new RegExp(`Stars: ${snapshot.stars}`),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Snapshot updated/)).toBeInTheDocument();
    expect(screen.getByText(/Recent activity counts repositories/i)).toBeInTheDocument();
  });

  it("shows source-linked experience, publications, and project milestones", () => {
    render(<App dataset={dataset as PortfolioData} />);

    const research = screen.getByRole("region", { name: "A track record you can follow." });
    expect(within(research).getByText("LLM Engineer")).toBeInTheDocument();
    expect(within(research).getByText("Neural Engineering Lead")).toBeInTheDocument();
    expect(within(research).getByText("Themis · AI-assisted legal document drafting")).toBeInTheDocument();
    expect(within(research).getByText("PAiNT: Perspective-Aware AI Identity and Narrative Toolkit for Generating Labeled Digital Footprints")).toBeInTheDocument();
    expect(within(research).getByRole("link", { name: /Publisher article for PAiNT/ })).toHaveAttribute(
      "href",
      "https://www.mdpi.com/2306-5729/11/7/163",
    );
  });

  it("filters and searches source-linked career and publication records", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const research = screen.getByRole("region", { name: "A track record you can follow." });

    fireEvent.click(within(research).getByRole("button", { name: /Publications/ }));
    expect(within(research).getByText("arXiv:2307.16289")).toBeInTheDocument();
    expect(within(research).queryByText("UHN OpenLab")).not.toBeInTheDocument();
    expect(within(research).getByText("4 of 22 records shown")).toBeInTheDocument();

    fireEvent.change(
      within(research).getByRole("searchbox", { name: /Search career and research records/ }),
      { target: { value: "coffee" } },
    );
    expect(within(research).getByText("Simulation Of Coffee Stain Effects Using ANSYS Fluent")).toBeInTheDocument();
    expect(within(research).getByText("1 of 22 records shown")).toBeInTheDocument();
  });

  it("switches career and research records into a filterable year timeline", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Timeline view" }));

    const timeline = screen.getByRole("region", { name: "Career and research timeline" });
    expect(within(timeline).getByText("2026", { selector: "strong" })).toBeInTheDocument();
    expect(within(timeline).getByText("PAiNT: Perspective-Aware AI Identity and Narrative Toolkit for Generating Labeled Digital Footprints")).toBeInTheDocument();
    expect(within(timeline).getByText("No source date")).toBeInTheDocument();
    expect(within(timeline).getByText("Neural Engineering Lead")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Roles/ }));
    expect(screen.getByText("11 of 22 records shown")).toBeInTheDocument();
    expect(within(timeline).queryByText("PAiNT: Perspective-Aware AI Identity and Narrative Toolkit for Generating Labeled Digital Footprints")).not.toBeInTheDocument();
    expect(within(timeline).getByText("LLM Engineer")).toBeInTheDocument();
  });

  it("copies a publication citation and recovers from empty research filters", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<App dataset={dataset as PortfolioData} />);
    const research = screen.getByRole("region", { name: "A track record you can follow." });

    fireEvent.click(within(research).getByRole("button", { name: /Copy citation for PAiNT/ }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("10.3390/data11070163"));
    expect(await within(research).findByText(/Citation copied for PAiNT/)).toBeInTheDocument();

    fireEvent.change(
      within(research).getByRole("searchbox", { name: /Search career and research records/ }),
      { target: { value: "not a real record" } },
    );
    expect(within(research).getByText("No career or research records match that search.")).toBeInTheDocument();
    fireEvent.click(within(research).getByRole("button", { name: "Reset record filters" }));
    expect(within(research).getByText("22 of 22 records shown")).toBeInTheDocument();
  });

  it("changes the recent-push window without changing source data", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    const snapshot = (dataset as PortfolioData).snapshot;
    expect(
      screen.getByRole("article", {
        name: new RegExp(`Repos pushed · 30 days: ${snapshot.repositoriesPushed30d}`),
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "7d" }));
    expect(
      screen.getByRole("article", {
        name: new RegExp(`Repos pushed · 7 days: ${snapshot.repositoriesPushed7d}`),
      }),
    ).toBeInTheDocument();
  });

  it("filters the featured work by category", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });
    fireEvent.click(within(work).getByRole("button", { name: "Agent systems" }));
    expect(within(work).getByText("Agent Systems Labs")).toBeInTheDocument();
    expect(within(work).queryByText("RAG Systems Labs")).not.toBeInTheDocument();
  });

  it("filters projects by the evidence a reviewer wants to inspect", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Tests & evaluation" }));

    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });
    expect(within(work).getByText("Agent Systems Labs")).toBeInTheDocument();
    expect(within(work).getByText("RAG Systems Labs")).toBeInTheDocument();
    expect(within(work).getByText("Inference Systems Portfolio")).toBeInTheDocument();
    expect(within(work).queryByText("Fleet Telemetry & vLLM Ops")).not.toBeInTheDocument();
  });

  it("lets an evidence signal chip filter related projects", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Filter by Replay evidence" })[0]);

    expect(screen.getByRole("button", { name: "Replay & fixtures" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/case studies shown/i)).toBeInTheDocument();
  });

  it("updates filter-chip counts against the other active facet", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });
    fireEvent.click(within(work).getByRole("button", { name: "Edge sensing" }));

    const edgeFilter = within(work).getByRole("button", { name: "Edge sensing" });
    expect(edgeFilter.querySelector(".filter-chip__count")).toHaveTextContent("1");
    fireEvent.click(within(work).getByRole("button", { name: "Tests & evaluation" }));
    expect(edgeFilter.querySelector(".filter-chip__count")).toHaveTextContent("0");
    expect(within(work).getByText("0 of 10 case studies shown")).toBeInTheDocument();
  });

  it("recovers from an empty combination of project filters", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });
    fireEvent.click(within(work).getByRole("button", { name: "Edge sensing" }));
    fireEvent.click(within(work).getByRole("button", { name: "Tests & evaluation" }));
    expect(within(work).getByText("No projects match this combination of filters.")).toBeInTheDocument();
    fireEvent.click(within(work).getByRole("button", { name: "Reset project filters" }));
    expect(within(work).getByText("Edge IMU Anomaly Detector")).toBeInTheDocument();
  });

  it("restores shareable filters and copies the current filtered view", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    window.history.replaceState({}, "", "/?area=Edge%20sensing&proof=replay");

    render(<App dataset={dataset as PortfolioData} />);
    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });

    expect(within(work).getByRole("button", { name: "Edge sensing" })).toHaveAttribute("aria-pressed", "true");
    expect(within(work).getByRole("button", { name: "Replay & fixtures" })).toHaveAttribute("aria-pressed", "true");
    expect(within(work).getByText("1 of 10 case studies shown")).toBeInTheDocument();
    expect(within(work).getByText("Edge IMU Anomaly Detector")).toBeInTheDocument();

    fireEvent.click(within(work).getByRole("button", { name: "Copy filtered view link" }));
    const copiedUrl = new URL(writeText.mock.calls[0][0]);
    expect(copiedUrl.searchParams.get("area")).toBe("Edge sensing");
    expect(copiedUrl.searchParams.get("proof")).toBe("replay");
    expect(copiedUrl.hash).toBe("#work");
  });

  it("shows the new robotics and edge case-study evidence and boundaries", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Open technical case study for Fleet Telemetry & vLLM Ops" }));
    expect(await screen.findByText(/not a live fleet/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Prometheus exporter" })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/fleet-telemetry-vllm-ops/tree/main/src/fleet_ops",
    );

    fireEvent.click(screen.getByRole("button", { name: "Close Fleet Telemetry & vLLM Ops case study" }));
    fireEvent.click(screen.getByRole("button", { name: "Open technical case study for Edge IMU Anomaly Detector" }));
    expect(await screen.findByText(/not a physical-device result/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Runtime capability check" })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/edge-imu-anomaly/blob/main/src/imu_edge/runtime_backends.py",
    );
  });

  it("opens a case study from its shared URL and copies a direct deep link", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    window.history.replaceState({}, "", "/?case=fleet-telemetry");

    render(<App dataset={dataset as PortfolioData} />);

    expect(await screen.findByText(/not a live fleet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy link to Fleet Telemetry & vLLM Ops case study" }));

    const copiedUrl = new URL(writeText.mock.calls[0][0]);
    expect(copiedUrl.searchParams.get("case")).toBe("fleet-telemetry");
    expect(copiedUrl.hash).toBe("#work");
  });

  it("shows and copies the repository-documented replay command", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    render(<App dataset={dataset as PortfolioData} />);

    fireEvent.click(screen.getByRole("button", { name: "Open technical case study for Fleet Telemetry & vLLM Ops" }));

    expect(screen.getByRole("heading", { name: "Run from the repository README" })).toBeInTheDocument();
    expect(screen.getByText(/python -m fleet_ops\.cli data\\telemetry\.jsonl --now 1700000060/)).toBeInTheDocument();
    expect(screen.getByText(/does not connect to a live MQTT broker or fleet/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copy documented command for Fleet Telemetry & vLLM Ops" }));

    expect(writeText).toHaveBeenCalledWith(
      '$env:PYTHONPATH = "src"\npython -m fleet_ops.cli data\\telemetry.jsonl --now 1700000060',
    );
    expect(await screen.findByText("Documented run command copied.")).toBeInTheDocument();
  });

  it("browses previous and next case studies without closing the dialog", () => {
    const projects = (dataset as PortfolioData).projects;
    const first = projects[0];
    const second = projects[1];
    render(<App dataset={dataset as PortfolioData} />);

    fireEvent.click(screen.getByRole("button", { name: `Open technical case study for ${first.name}` }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: first.name })).toBeInTheDocument();
    expect(screen.getByText(`1 of ${projects.length}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: `Next case study: ${second.name}` }));
    expect(within(dialog).getByRole("heading", { name: second.name })).toBeInTheDocument();
    expect(screen.getByText(`2 of ${projects.length}`)).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).get("case")).toBe(second.id);
  });

  it("compares selected case studies using documented evidence and limits", () => {
    render(<App dataset={dataset as PortfolioData} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Fleet Telemetry & vLLM Ops to comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Edge IMU Anomaly Detector to comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Agent Systems Labs to comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Add RAG Systems Labs to comparison" }));

    const tray = screen.getByRole("region", { name: "Selected projects for comparison" });
    expect(within(tray).getByText("3 of 3 selected")).toBeInTheDocument();
    expect(within(tray).getByText(/compare up to three projects/i)).toBeInTheDocument();
    fireEvent.click(within(tray).getByRole("button", { name: "Compare selected" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Compare selected case studies" })).toBeInTheDocument();
    expect(screen.getByText(/not a live fleet/i)).toBeInTheDocument();
    expect(screen.getByText(/not a physical-device result/i)).toBeInTheDocument();
    expect(screen.getByText(/not a ranking or a performance claim/i)).toBeInTheDocument();
  });

  it("copies and restores a comparison link with repository evidence sources", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    const { unmount } = render(<App dataset={dataset as PortfolioData} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Fleet Telemetry & vLLM Ops to comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Edge IMU Anomaly Detector to comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Copy comparison link" }));

    const copiedUrl = new URL(writeText.mock.calls[0][0]);
    expect(copiedUrl.searchParams.get("compare")).toBe("fleet-telemetry,edge-imu");
    expect(copiedUrl.searchParams.get("view")).toBe("compare");

    unmount();
    window.history.replaceState({}, "", copiedUrl.toString());
    render(<App dataset={dataset as PortfolioData} />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { name: "Compare selected case studies" })).toBeInTheDocument();
    expect(within(dialog).getAllByRole("link", { name: "Repository README" })).toHaveLength(2);
  });

  it("closes an opened case study when browser back leaves the detail URL", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Open technical case study for Fleet Telemetry & vLLM Ops" }));

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    window.history.back();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("uses the hero system stages to filter related work", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Context" }));

    const work = screen.getByRole("region", { name: /systems with inspectable decisions/i });
    expect(within(work).getByRole("button", { name: "Retrieval" })).toHaveAttribute("aria-pressed", "true");
    expect(within(work).getByText("RAG Systems Labs")).toBeInTheDocument();
    expect(within(work).queryByText("Agent Systems Labs")).not.toBeInTheDocument();
  });

  it("moves through the hero system stages with arrow keys", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const stages = screen.getByRole("group", { name: /Use arrow keys to move through context/i });
    const context = within(stages).getByRole("button", { name: "Context" });
    fireEvent.keyDown(context, { key: "ArrowRight" });

    expect(within(stages).getByRole("button", { name: "Proposal" })).toHaveAttribute("aria-pressed", "true");
    expect(within(stages).getByRole("button", { name: "Context" })).not.toHaveFocus();
    expect(screen.getByRole("button", { name: /Explore Agent systems work/i })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Selected pipeline stage: Proposal, 2 of 4/i })).toBeInTheDocument();
  });

  it("lets readers pause the decorative motion", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause motion" }));

    expect(screen.getByRole("button", { name: "Play motion" })).toHaveAttribute("aria-pressed", "true");
    expect(document.getElementById("top")).toHaveAttribute("data-motion-paused", "true");
  });

  it("opens the mobile section navigation", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const trigger = screen.getByRole("button", { name: "Open section navigation", hidden: true });
    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("navigation", { name: "Main navigation" })).toHaveClass("is-open");
  });

  it("searches the public repository explorer", () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.change(screen.getByRole("searchbox", { name: /search public repositories/i }), {
      target: { value: "AIAgents" },
    });
    const explorer = screen.getByRole("region", { name: /browse the rest of the work/i });
    expect(within(explorer).getByRole("link", { name: /AIAgents/i })).toBeInTheDocument();
    expect(within(explorer).queryByRole("link", { name: /RAGSystemLabs/i })).not.toBeInTheDocument();
  });

  it("opens a project case study from the keyboard command palette", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });

    const search = screen.getByRole("combobox", { name: /search projects and page sections/i });
    fireEvent.change(search, { target: { value: "Agent Systems Labs" } });
    fireEvent.keyDown(search, { key: "Enter" });

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "What this does not claim" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Repository README" })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/AIAgents/blob/main/README.md",
    );
  });

  it("shows helpful empty-search recovery and resets the repository explorer", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const search = screen.getByRole("searchbox", { name: /search public repositories/i });
    fireEvent.change(search, { target: { value: "nothing-matches-this" } });

    const explorer = screen.getByRole("region", { name: /browse the rest of the work/i });
    expect(within(explorer).getByText("No repositories match those filters.")).toBeInTheDocument();
    fireEvent.click(within(explorer).getByRole("button", { name: "Reset search and language" }));
    expect(search).toHaveValue("");
    expect(within(explorer).queryByText("No repositories match those filters.")).not.toBeInTheDocument();
    expect(within(explorer).getByRole("status")).toHaveTextContent(/Showing 12 of \d+ matching repositories/);
    fireEvent.change(search, { target: { value: "AIAgents" } });
    expect(within(explorer).getByRole("link", { name: /AIAgents/i })).toBeInTheDocument();
  });

  it("includes a direct LinkedIn route in the contact section", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const contact = screen.getByRole("region", { name: /let’s talk about systems that need evidence/i });
    expect(within(contact).getByRole("link", { name: /connect on linkedin/i })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/a-s-70a471a3/",
    );
  });

  it("maps projects by category and exposes their documented methods", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const universe = screen.getByRole("region", { name: "Repository universe" });
    fireEvent.click(within(universe).getByRole("button", { name: "Research engineering" }));

    expect(within(universe).getByRole("heading", { name: "EEG Pain-Response Analysis" })).toBeInTheDocument();
    expect(within(universe).getAllByText("LOSO validation").length).toBeGreaterThan(0);
    expect(within(universe).getByRole("link", { name: /EEG-Analysis-Review/ })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/EEG-Analysis-Review",
    );
    fireEvent.click(within(universe).getByRole("button", { name: /open technical case study/i }));
    expect(screen.getByRole("dialog")).toHaveTextContent(/not a clinically validated test/i);
  });

  it("filters the source map by project maturity and selectable stack tags", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const universe = screen.getByRole("region", { name: "Repository universe" });
    const maturity = within(universe).getByRole("combobox", { name: "Project maturity" });
    fireEvent.change(maturity, { target: { value: "Exploratory research" } });
    expect(within(universe).getByRole("button", { name: /EEG Pain-Response Analysis/ })).toBeInTheDocument();
    expect(within(universe).queryByRole("button", { name: /Agent Systems Labs/ })).not.toBeInTheDocument();

    fireEvent.change(maturity, { target: { value: "All maturities" } });
    fireEvent.click(within(universe).getByText(/Browse documented tools and methods/));
    fireEvent.click(within(universe).getByRole("button", { name: "LOSO validation" }));
    expect(within(universe).getByRole("searchbox", { name: /search projects, tools, and evidence/i })).toHaveValue("LOSO validation");
    expect(within(universe).getByRole("button", { name: /EEG Pain-Response Analysis/ })).toBeInTheDocument();
  });

  it("shows the evaluation split warning and synthetic EEG calculations", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const labs = screen.getByRole("region", { name: /explore the system, not just the headline/i });
    fireEvent.click(within(labs).getByRole("button", { name: "Evaluation" }));
    fireEvent.click(within(labs).getByRole("button", { name: "Random row split" }));
    expect(within(labs).getByRole("status")).toHaveTextContent(/can mix one participant across train and test/i);

    fireEvent.click(within(labs).getByRole("button", { name: "EEG signal" }));
    expect(within(labs).getByRole("img", { name: /synthetic alpha frequency waveform/i })).toBeInTheDocument();
    expect(within(labs).getByText(/Synthetic demonstration signal only/i)).toBeInTheDocument();
    fireEvent.change(within(labs).getByRole("combobox", { name: "Channel" }), {
      target: { value: "C3" },
    });
    expect(within(labs).getByRole("img", { name: /channel C3/i })).toBeInTheDocument();
    expect(within(labs).getByText(/RMS · synthetic samples/i)).toBeInTheDocument();
  });

  it("labels notebook EEG comparisons as historical and exposes the preprocessing audit", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const labs = screen.getByRole("region", { name: /explore the system, not just the headline/i });
    fireEvent.click(within(labs).getByRole("button", { name: "Evaluation" }));

    const comparison = within(labs).getByRole("region", { name: /classifier comparison/i });
    const resultsTable = within(comparison).getByRole("table");
    expect(resultsTable).toBeInTheDocument();
    expect(within(resultsTable).getAllByRole("row")).toHaveLength(7);
    expect(within(resultsTable).getByText("0.8497")).toBeInTheDocument();
    expect(within(resultsTable).getByText("0.7883")).toBeInTheDocument();
    expect(within(comparison).getByText(/all 781 epochs before the LOSO split/i)).toBeInTheDocument();
    expect(within(comparison).getByRole("link", { name: /classification notebook/i })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/EEG-Analysis-Review/blob/main/Amar/04_classification_results.ipynb",
    );
    expect(within(comparison).queryByText(/not rendered without a verified result artifact/i)).not.toBeInTheDocument();
  });

  it("ranks historical EEG model outputs by the selected metric", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const labs = screen.getByRole("region", { name: /explore the system, not just the headline/i });
    fireEvent.click(within(labs).getByRole("button", { name: "Evaluation" }));
    const comparison = within(labs).getByRole("region", { name: /classifier comparison/i });
    const aucRank = within(comparison).getByRole("list", {
      name: "Historical notebook outputs ranked by ROC AUC",
    });
    expect(within(aucRank).getAllByRole("listitem")[1]).toHaveTextContent("Logistic-L2");

    fireEvent.click(within(comparison).getByRole("button", { name: "Rank by accuracy" }));
    const accuracyRank = within(comparison).getByRole("list", {
      name: "Historical notebook outputs ranked by Accuracy",
    });
    expect(within(accuracyRank).getAllByRole("listitem")[1]).toHaveTextContent("Gradient Boost");
  });

  it("provides an evidence-linked technical-insights view", () => {
    render(<App dataset={dataset as PortfolioData} />);
    const insights = screen.getByRole("region", { name: /the decision is the work/i });
    expect(within(insights).getByRole("heading", { name: "Agent Systems Labs" })).toBeInTheDocument();
    expect(within(insights).getByText(/authorization example denies access before credential use/i)).toBeInTheDocument();
    expect(within(insights).getByRole("link", { name: /repository readme for agent systems labs technical insight/i })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/AIAgents/blob/main/README.md",
    );
  });

  it("renders the dedicated capabilities route from curated project data", () => {
    window.history.replaceState({}, "", "/capabilities/");
    render(<App dataset={dataset as PortfolioData} />);
    expect(screen.getByRole("heading", { name: /a capability is only as useful as its evidence/i })).toBeInTheDocument();
    const agentHeading = screen.getByRole("heading", { name: "Agent Systems Labs" });
    expect(agentHeading).toBeInTheDocument();
    expect(within(agentHeading.closest("article") as HTMLElement).getByRole("link", { name: "Repository" })).toHaveAttribute(
      "href",
      "https://github.com/AmDeep/AIAgents",
    );
  });

  it("has no structural accessibility violations on the capabilities route", async () => {
    window.history.replaceState({}, "", "/capabilities/");
    const { container } = render(<App dataset={dataset as PortfolioData} />);
    const report = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(report.violations).toEqual([]);
  });

  it("updates the lazy 3D robotics scene and can pause pose controls", async () => {
    render(<App dataset={dataset as PortfolioData} />);
    const labs = screen.getByRole("region", { name: /explore the system, not just the headline/i });
    fireEvent.click(within(labs).getByRole("button", { name: "Robotics" }));
    expect(await within(labs).findByTestId("robotics-scene-3d")).toBeInTheDocument();
    const shoulder = within(labs).getByRole("slider", { name: "Shoulder" });
    fireEvent.change(shoulder, { target: { value: "65" } });
    expect(shoulder).toHaveValue("65");
    expect(within(labs).getByText(/End-effector position · illustrative units/i)).toBeInTheDocument();

    fireEvent.click(within(labs).getByRole("button", { name: "Pause pose updates" }));
    expect(within(labs).getByRole("slider", { name: "Shoulder" })).toBeDisabled();
  });

  it("has no structural accessibility violations in the initial profile view", async () => {
    const { container } = render(<App dataset={dataset as PortfolioData} />);
    const report = await axe.run(container, {
      rules: { "color-contrast": { enabled: false } },
    });
    expect(report.violations.map((violation) => violation.id)).toEqual([]);
  });
});
