import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
} from "d3-force";
import type { SimulationLinkDatum, SimulationNodeDatum } from "d3-force";
import type { PortfolioProject } from "./types";

export interface DocumentedRelationship {
  id: string;
  from: PortfolioProject;
  to: PortfolioProject;
  technologies: string[];
}

export interface GraphPoint {
  x: number;
  y: number;
}

interface LayoutNode extends SimulationNodeDatum {
  id: string;
}

interface LayoutLink extends SimulationLinkDatum<LayoutNode> {
  source: string | LayoutNode;
  target: string | LayoutNode;
}

export function buildDocumentedRelationships(
  projects: PortfolioProject[],
  technologiesByProject: Record<string, string[]>,
): DocumentedRelationship[] {
  const pairs: DocumentedRelationship[] = [];
  for (let fromIndex = 0; fromIndex < projects.length; fromIndex += 1) {
    for (let toIndex = fromIndex + 1; toIndex < projects.length; toIndex += 1) {
      const from = projects[fromIndex];
      const to = projects[toIndex];
      const right = new Set(technologiesByProject[to.id] ?? []);
      const shared = [...new Set(technologiesByProject[from.id] ?? [])]
        .filter((technology) => right.has(technology))
        .sort((left, rightValue) => left.localeCompare(rightValue));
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
}

export function findShortestRelationshipPath(
  projectIds: string[],
  relationships: DocumentedRelationship[],
  startId: string,
  endId: string,
) {
  if (startId === endId && projectIds.includes(startId)) return [startId];
  if (!projectIds.includes(startId) || !projectIds.includes(endId)) return null;
  const adjacency = new Map<string, string[]>();
  for (const id of projectIds) adjacency.set(id, []);
  for (const relationship of relationships) {
    adjacency.get(relationship.from.id)?.push(relationship.to.id);
    adjacency.get(relationship.to.id)?.push(relationship.from.id);
  }
  const queue = [startId];
  const previous = new Map<string, string | null>([[startId, null]]);
  while (queue.length) {
    const current = queue.shift()!;
    for (const neighbor of adjacency.get(current) ?? []) {
      if (previous.has(neighbor)) continue;
      previous.set(neighbor, current);
      if (neighbor === endId) {
        const path = [endId];
        let parent: string | null = current;
        while (parent) {
          path.unshift(parent);
          parent = previous.get(parent) ?? null;
        }
        return path;
      }
      queue.push(neighbor);
    }
  }
  return null;
}

function seededRandom(seedText: string) {
  let seed = [...seedText].reduce((value, character) => (value * 31 + character.charCodeAt(0)) >>> 0, 1);
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
}

export function stableForceLayout(
  projectIds: string[],
  relationships: DocumentedRelationship[],
  width = 1000,
  height = 600,
): Map<string, GraphPoint> {
  if (!projectIds.length) return new Map();
  const seedText = projectIds.join("|");
  const random = seededRandom(seedText);
  const nodes: LayoutNode[] = projectIds.map((id, index) => {
    const angle = (2 * Math.PI * index) / Math.max(1, projectIds.length);
    return {
      id,
      x: width / 2 + Math.cos(angle) * width * 0.29 + (random() - 0.5) * 18,
      y: height / 2 + Math.sin(angle) * height * 0.28 + (random() - 0.5) * 18,
    };
  });
  const links: LayoutLink[] = relationships.map((relationship) => ({
    source: relationship.from.id,
    target: relationship.to.id,
  }));
  const simulation = forceSimulation<LayoutNode>(nodes)
    .randomSource(random)
    .force("charge", forceManyBody<LayoutNode>().strength(-240))
    .force("center", forceCenter<LayoutNode>(width / 2, height / 2))
    .force("collision", forceCollide<LayoutNode>(132).iterations(2))
    .force(
      "link",
      forceLink<LayoutNode, LayoutLink>(links)
        .id((node) => node.id)
        .distance(220)
        .strength(0.14),
    )
    .stop();
  for (let index = 0; index < 340; index += 1) simulation.tick();

  const minimumXSpacing = Math.min(318, width * 0.64);
  const minimumYSpacing = Math.min(126, height * 0.22);
  const clampX = (value: number) => Math.max(minimumXSpacing / 2 + 10, Math.min(width - minimumXSpacing / 2 - 10, value));
  const clampY = (value: number) => Math.max(minimumYSpacing / 2 + 8, Math.min(height - minimumYSpacing / 2 - 8, value));
  nodes.forEach((node) => {
    node.x = clampX(node.x ?? width / 2);
    node.y = clampY(node.y ?? height / 2);
  });

  // The visible map nodes are text cards, so circle-based collision alone can
  // leave their rectangular labels overlapping. Resolve that after the force
  // pass while retaining the force layout's relative organization.
  for (let pass = 0; pass < 240; pass += 1) {
    let collisionFound = false;
    for (let leftIndex = 0; leftIndex < nodes.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < nodes.length; rightIndex += 1) {
        const left = nodes[leftIndex];
        const right = nodes[rightIndex];
        const deltaX = (left.x ?? width / 2) - (right.x ?? width / 2);
        const deltaY = (left.y ?? height / 2) - (right.y ?? height / 2);
        const overlapX = minimumXSpacing - Math.abs(deltaX);
        const overlapY = minimumYSpacing - Math.abs(deltaY);
        if (overlapX <= 0 || overlapY <= 0) continue;
        collisionFound = true;
        if (overlapX < overlapY) {
          const direction = deltaX === 0 ? ((leftIndex + rightIndex) % 2 ? 1 : -1) : Math.sign(deltaX);
          const offset = overlapX / 2 + 0.5;
          left.x = clampX((left.x ?? width / 2) + direction * offset);
          right.x = clampX((right.x ?? width / 2) - direction * offset);
        } else {
          const direction = deltaY === 0 ? ((leftIndex + rightIndex) % 2 ? 1 : -1) : Math.sign(deltaY);
          const offset = overlapY / 2 + 0.5;
          left.y = clampY((left.y ?? height / 2) + direction * offset);
          right.y = clampY((right.y ?? height / 2) - direction * offset);
        }
      }
    }
    if (!collisionFound) break;
  }

  const hasLabelOverlap = nodes.some((left, leftIndex) =>
    nodes.slice(leftIndex + 1).some((right) => {
      const deltaX = Math.abs((left.x ?? width / 2) - (right.x ?? width / 2));
      const deltaY = Math.abs((left.y ?? height / 2) - (right.y ?? height / 2));
      return deltaX < minimumXSpacing && deltaY < minimumYSpacing;
    }),
  );
  if (hasLabelOverlap) {
    const columns = Math.max(1, Math.min(nodes.length, Math.floor((width - minimumXSpacing) / minimumXSpacing) + 1));
    const rows = Math.ceil(nodes.length / columns);
    const ordered = [...nodes].sort(
      (left, right) =>
        (left.y ?? height / 2) - (right.y ?? height / 2) ||
        (left.x ?? width / 2) - (right.x ?? width / 2) ||
        left.id.localeCompare(right.id),
    );
    const spacingX = columns > 1 ? (width - minimumXSpacing) / (columns - 1) : 0;
    const spacingY = rows > 1 ? (height - minimumYSpacing) / (rows - 1) : 0;
    for (let row = 0; row < rows; row += 1) {
      const rowNodes = ordered.slice(row * columns, (row + 1) * columns);
      const firstColumn = (columns - rowNodes.length) / 2;
      rowNodes.forEach((node, column) => {
        node.x = minimumXSpacing / 2 + spacingX * (firstColumn + column);
        node.y = minimumYSpacing / 2 + spacingY * row;
      });
    }
  }

  return new Map(
    nodes.map((node) => [
      node.id,
      {
        x: Math.max(74, Math.min(width - 74, node.x ?? width / 2)),
        y: Math.max(48, Math.min(height - 48, node.y ?? height / 2)),
      },
    ]),
  );
}
