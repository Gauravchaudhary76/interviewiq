"use client";

import React, { useState } from "react";
import { Plus, Trash2, Link2, Layers } from "lucide-react";
import { Button, Badge } from "@/components/ui/primitives";

export interface DesignNode {
  id: string;
  label: string;
  kind: string;
  x: number;
  y: number;
}

export interface DesignEdge {
  id: string;
  from: string;
  to: string;
  label: string;
}

export interface WhiteboardPayload {
  nodes: DesignNode[];
  edges: DesignEdge[];
  notes: string;
}

const COMPONENT_PALETTE = [
  { kind: "Client", label: "Web / Mobile Client" },
  { kind: "CDN", label: "CDN Edge" },
  { kind: "LB", label: "Load Balancer" },
  { kind: "Gateway", label: "API Gateway" },
  { kind: "Service", label: "Core Service" },
  { kind: "Cache", label: "Redis Cache" },
  { kind: "DB", label: "PostgreSQL / NoSQL" },
  { kind: "Queue", label: "Kafka / Queue" },
  { kind: "Storage", label: "Object Storage" },
];

export function SystemDesignCanvas({
  value,
  onChange,
}: {
  value: WhiteboardPayload;
  onChange: (next: WhiteboardPayload) => void;
}) {
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function addNode(kind: string, label: string) {
    const id = `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const idx = value.nodes.length;
    const next: WhiteboardPayload = {
      ...value,
      nodes: [
        ...value.nodes,
        {
          id,
          kind,
          label,
          x: 40 + ((idx * 55) % 420),
          y: 40 + ((idx * 45) % 210),
        },
      ],
    };
    onChange(next);
  }

  function removeNode(id: string) {
    onChange({
      ...value,
      nodes: value.nodes.filter((n) => n.id !== id),
      edges: value.edges.filter((e) => e.from !== id && e.to !== id),
    });
  }

  function handleNodeClick(id: string) {
    if (!connectFrom) return;
    if (connectFrom === id) {
      setConnectFrom(null);
      return;
    }
    const exists = value.edges.some(
      (e) => (e.from === connectFrom && e.to === id) || (e.from === id && e.to === connectFrom)
    );
    if (!exists) {
      onChange({
        ...value,
        edges: [
          ...value.edges,
          { id: `e-${Date.now().toString(36)}`, from: connectFrom, to: id, label: "HTTPS / RPC" },
        ],
      });
    }
    setConnectFrom(null);
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950/90 p-3 space-y-3 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-cyan-400" />
          <span className="text-xs font-semibold">Interactive Architecture Whiteboard</span>
          <Badge tone="cyan">{value.nodes.length} nodes</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {COMPONENT_PALETTE.map((item) => (
            <button
              key={item.kind}
              type="button"
              onClick={() => addNode(item.kind, item.label)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[11px] font-medium border border-slate-700 cursor-pointer"
            >
              <Plus className="h-3 w-3 text-indigo-400" /> {item.kind}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative h-72 w-full rounded-xl border border-slate-800 bg-[#060913] overflow-hidden select-none"
        onMouseMove={(e) => {
          if (!draggingId) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.max(8, Math.min(rect.width - 140, e.clientX - rect.left - 65));
          const y = Math.max(8, Math.min(rect.height - 52, e.clientY - rect.top - 22));
          onChange({
            ...value,
            nodes: value.nodes.map((n) => (n.id === draggingId ? { ...n, x, y } : n)),
          });
        }}
        onMouseUp={() => setDraggingId(null)}
        onMouseLeave={() => setDraggingId(null)}
      >
        <svg className="absolute inset-0 w-full h-full pointer-events-none">
          {value.edges.map((edge) => {
            const a = value.nodes.find((n) => n.id === edge.from);
            const b = value.nodes.find((n) => n.id === edge.to);
            if (!a || !b) return null;
            return (
              <line
                key={edge.id}
                x1={a.x + 68}
                y1={a.y + 22}
                x2={b.x + 68}
                y2={b.y + 22}
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="4 3"
              />
            );
          })}
        </svg>

        {value.nodes.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-500">
            Click components above to place them on the canvas. Drag to arrange, click Link to connect.
          </div>
        )}

        {value.nodes.map((node) => (
          <div
            key={node.id}
            style={{ left: node.x, top: node.y }}
            onMouseDown={() => setDraggingId(node.id)}
            onClick={() => handleNodeClick(node.id)}
            className={`absolute w-36 rounded-xl border px-2.5 py-2 text-xs shadow-lg cursor-grab active:cursor-grabbing ${
              connectFrom === node.id
                ? "border-cyan-400 bg-cyan-950/80"
                : "border-indigo-500/40 bg-slate-900/95"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="font-semibold text-[11px] text-indigo-300 truncate">{node.kind}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConnectFrom(connectFrom === node.id ? null : node.id);
                  }}
                  title="Connect to another component"
                  className="text-cyan-400 hover:text-cyan-300"
                >
                  <Link2 className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeNode(node.id);
                  }}
                  title="Remove"
                  className="text-slate-400 hover:text-rose-400"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-200 truncate mt-0.5">{node.label}</p>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          {connectFrom
            ? "Click a target component to connect..."
            : "Whiteboard state syncs automatically with the AI System Design Interviewer."}
        </span>
        {value.edges.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange({ ...value, edges: [] })}
          >
            Clear Links
          </Button>
        )}
      </div>
    </div>
  );
}
