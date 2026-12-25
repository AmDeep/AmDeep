import { describe, expect, it } from "vitest";
import type { PortfolioProject } from "./types";
import {
  buildDocumentedRelationships,
  findShortestRelationshipPath,
  stableForceLayout,
} from "./repositoryGraph";

const project = (id: string) =>
  ({
    id,
    name: id,
    repo: id,
    url: `https://example.test/${id}`,
    category: "Systems",
    scope: "test",
    maturity: "Tested",
    summary: "test",
    evidence: "test",
    featured: false,
    color: "#5ed9c5",
    language: "TypeScript",
    stars: 0,
    forks: 0,
    pushedAt: null,
  }) as PortfolioProject;

describe("documented repository graph", () => {
  const projects = [project("a"), project("b"), project("c"), project("isolated")];

  it("links project pairs only by exact shared documented technologies", () => {
    const links = buildDocumentedRelationships(projects, {
      a: ["TypeScript", "React"],
      b: ["React", "Vite"],
      c: ["Vite"],
      isolated: ["Rust"],
    });
    expect(links.map((link) => [link.from.id, link.to.id, link.technologies])).toEqual([
      ["a", "b", ["React"]],
      ["b", "c", ["Vite"]],
    ]);
  });

  it("finds shortest paths and reports disconnected projects", () => {
    const links = buildDocumentedRelationships(projects, {
      a: ["React"],
      b: ["React", "Vite"],
      c: ["Vite"],
      isolated: ["Rust"],
    });
    expect(findShortestRelationshipPath(["a", "b", "c", "isolated"], links, "a", "c")).toEqual(["a", "b", "c"]);
    expect(findShortestRelationshipPath(["a", "b", "c", "isolated"], links, "a", "isolated")).toBeNull();
  });

  it("creates stable positions for the same filtered project set", () => {
    const links = buildDocumentedRelationships(projects, {
      a: ["React"],
      b: ["React"],
      c: ["Vite"],
      isolated: ["Rust"],
    });
    const first = stableForceLayout(projects.map((item) => item.id), links);
    const second = stableForceLayout(projects.map((item) => item.id), links);
    expect([...first]).toEqual([...second]);
    expect([...first.values()].every(({ x, y }) => x >= 74 && x <= 926 && y >= 48 && y <= 552)).toBe(true);
  });

  it("keeps label-sized map cards from overlapping", () => {
    const points = [...stableForceLayout(Array.from({ length: 10 }, (_, index) => `project-${index}`), [])];
    for (let leftIndex = 0; leftIndex < points.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < points.length; rightIndex += 1) {
        const left = points[leftIndex][1];
        const right = points[rightIndex][1];
        expect(Math.abs(left.x - right.x) >= 318 || Math.abs(left.y - right.y) >= 126).toBe(true);
      }
    }
  });
});
