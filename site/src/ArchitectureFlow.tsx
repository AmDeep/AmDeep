import { useMemo, useState } from "react";
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useReducedMotion } from "motion/react";

type FlowKind = "rag" | "agents";
type WorkflowNode = {
  id: string;
  label: string;
  description: string;
  position: { x: number; y: number };
};

const workflowDefinitions: Record<FlowKind, WorkflowNode[]> = {
  rag: [
    { id: "question", label: "User query", description: "Start with a question and keep its intent attached to the retrieval run.", position: { x: 0, y: 0 } },
    { id: "process", label: "Query processing", description: "Normalize the text and prepare a deterministic local search query.", position: { x: 220, y: 0 } },
    { id: "embedding", label: "Embedding", description: "Use a hashed-token vector approximation; this is not a learned embedding model.", position: { x: 440, y: 0 } },
    { id: "vector", label: "Vector retrieval", description: "Rank local fixture passages using the deterministic token-vector similarity.", position: { x: 440, y: 140 } },
    { id: "keyword", label: "Keyword retrieval", description: "Rank local fixture passages using exact normalized-token overlap.", position: { x: 220, y: 140 } },
    { id: "hybrid", label: "Hybrid retrieval", description: "Combine lexical and vector-approximation scores using the visible weights.", position: { x: 0, y: 140 } },
    { id: "rerank", label: "Reranking", description: "Optionally reorder selected candidates using lexical overlap.", position: { x: 0, y: 280 } },
    { id: "context", label: "Context selection", description: "Keep passages that fit the configured token approximation.", position: { x: 220, y: 280 } },
    { id: "answer", label: "Answer generation", description: "Join selected source sentences into a deterministic extractive demonstration.", position: { x: 440, y: 280 } },
    { id: "grounding", label: "Grounding validation", description: "Compare cited answer terms with the selected local source context.", position: { x: 660, y: 280 } },
  ],
  agents: [
    { id: "request", label: "User request", description: "Choose a bounded local demonstration task.", position: { x: 0, y: 0 } },
    { id: "plan", label: "Task planning", description: "Break the task into a finite sequence with explicit expected results.", position: { x: 220, y: 0 } },
    { id: "policy", label: "Policy validation", description: "Check declared limits before selecting a local tool.", position: { x: 440, y: 0 } },
    { id: "tool", label: "Tool selection", description: "Choose a read-only local fixture tool whose contract matches the task.", position: { x: 660, y: 0 } },
    { id: "permission", label: "Permission check", description: "Require explicit permission before exposing tool input or executing the simulation.", position: { x: 660, y: 140 } },
    { id: "execute", label: "Tool execution", description: "Run deterministic in-browser fixture logic with an optional injected failure.", position: { x: 440, y: 140 } },
    { id: "validate", label: "Result validation", description: "Check the result shape and declared safety boundary.", position: { x: 220, y: 140 } },
    { id: "recover", label: "Retry and recovery", description: "Retry only when the configured budget permits it; recovery returns to the tool.", position: { x: 0, y: 140 } },
    { id: "respond", label: "Final response", description: "Show the verified local result and remaining limitations.", position: { x: 0, y: 280 } },
  ],
};

const workflowConnections: Record<FlowKind, { source: string; target: string }[]> = {
  rag: [
    { source: "question", target: "process" },
    { source: "process", target: "embedding" },
    { source: "process", target: "keyword" },
    { source: "embedding", target: "vector" },
    { source: "vector", target: "hybrid" },
    { source: "keyword", target: "hybrid" },
    { source: "hybrid", target: "rerank" },
    { source: "rerank", target: "context" },
    { source: "context", target: "answer" },
    { source: "answer", target: "grounding" },
  ],
  agents: [
    { source: "request", target: "plan" },
    { source: "plan", target: "policy" },
    { source: "policy", target: "tool" },
    { source: "tool", target: "permission" },
    { source: "permission", target: "execute" },
    { source: "execute", target: "validate" },
    { source: "validate", target: "respond" },
    { source: "validate", target: "recover" },
    { source: "recover", target: "tool" },
  ],
};

/**
 * A draggable, zoomable and pannable architecture map. The nodes are explanatory;
 * the RAG and agent workbenches below them perform the deterministic local run.
 */
export function ArchitectureFlow({
  kind,
  activeNodeId,
  onActiveNodeChange,
}: {
  kind: FlowKind;
  activeNodeId?: string;
  onActiveNodeChange?: (id: string) => void;
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(activeNodeId ?? workflowDefinitions[kind][0].id);
  const reducedMotion = useReducedMotion();
  const definition = workflowDefinitions[kind];
  const nodes = useMemo<Node[]>(
    () =>
      definition.map((item) => ({
        id: item.id,
        position: item.position,
        data: { label: item.label },
        style: {
          width: 176,
          borderRadius: 12,
          padding: "13px 14px",
          border: `1px solid ${item.id === selectedNodeId ? "#5ed9c5" : "#2b4052"}`,
          background: item.id === selectedNodeId ? "#17343a" : "#121e2b",
          color: "#eef4f7",
          boxShadow: item.id === selectedNodeId ? "0 0 0 3px rgba(94,217,197,.11)" : "none",
          fontFamily: "DM Sans, sans-serif",
          fontSize: 13,
        },
      })),
    [definition, selectedNodeId],
  );
  const edges = useMemo<Edge[]>(
    () => {
      const connections = workflowConnections[kind];
      return connections.map(({ source, target }) => {
        const isConnectedToSelection = source === activeNodeId || target === activeNodeId;
        return {
        id: `${source}-${target}`,
        source,
        target,
        type: "smoothstep",
        animated: !reducedMotion && isConnectedToSelection,
        markerEnd: { type: MarkerType.ArrowClosed, color: "#5ed9c5" },
        style: {
          stroke: isConnectedToSelection ? "#5ed9c5" : "#456176",
          strokeWidth: isConnectedToSelection ? 2.2 : 1.4,
          opacity: isConnectedToSelection ? 0.95 : 0.5,
        },
      };
      });
    },
    [activeNodeId, kind, reducedMotion],
  );
  const selected = definition.find((item) => item.id === selectedNodeId) ?? definition[0];

  return (
    <div className="il-flow-shell">
      <div className="il-flow-canvas" role="group" aria-label={`${kind === "rag" ? "Retrieval" : "Agent"} architecture. Drag nodes, pan, and zoom to inspect the flow.`}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.45}
          maxZoom={1.8}
          panOnScroll
          nodesDraggable
          nodesConnectable={false}
          elementsSelectable
          onNodeClick={(_, node) => {
            setSelectedNodeId(node.id);
            onActiveNodeChange?.(node.id);
          }}
          aria-label={`${kind === "rag" ? "Retrieval" : "Agent"} architecture flow`}
        >
          <Background color="#283a4a" gap={20} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <div className="il-flow-inspector" aria-live="polite">
        <span>SELECTED STAGE</span>
        <strong>{selected.label}</strong>
        <p>{selected.description}</p>
        <div className="il-flow-stage-list" role="group" aria-label="Select an architecture stage">
          {definition.map((item, index) => (
            <button
              type="button"
              key={item.id}
              aria-pressed={selectedNodeId === item.id}
              onClick={() => {
                setSelectedNodeId(item.id);
                onActiveNodeChange?.(item.id);
              }}
            >
              {String(index + 1).padStart(2, "0")} {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ArchitectureFlow;
