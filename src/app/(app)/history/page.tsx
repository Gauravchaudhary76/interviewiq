"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { History, ArrowRight, GitCompare, RotateCcw, Trash2 } from "lucide-react";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";

interface HistorySession {
  id: string;
  title: string;
  mode: string;
  personality: string;
  difficulty: string;
  status: string;
  durationSeconds: number;
  isDemo: boolean;
  createdAt: string;
  report: {
    id: string;
    overallScore: number;
    technicalScore: number;
    communicationScore: number;
    weakTopics: string[];
  } | null;
}

export default function InterviewHistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<HistorySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/interviews");
      if (res.ok) {
        const d = await res.json();
        setSessions(d.sessions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : prev.length >= 2
          ? [prev[1], id]
          : [...prev, id]
    );
  }

  async function repeatInterview(s: HistorySession) {
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `${s.title.replace(/^\[Demo\]\s*/, "")} (Retry)`,
        mode: s.mode,
        personality: s.personality,
        difficulty: s.difficulty,
        durationMinutes: Math.max(15, Math.round(s.durationSeconds / 60) || 25),
      }),
    });
    if (res.ok) {
      const d = await res.json();
      router.push(`/interviews/${d.session.id}`);
    }
  }

  async function deleteSession(id: string) {
    await fetch(`/api/interviews/${id}`, { method: "DELETE" });
    setCompareIds((prev) => prev.filter((x) => x !== id));
    await load();
  }

  if (loading) return <Skeleton className="h-96" />;

  const compared = compareIds
    .map((id) => sessions.find((s) => s.id === id))
    .filter((s): s is HistorySession => Boolean(s));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <History className="h-7 w-7 text-indigo-400" /> Interview History &amp; Progression
          </h1>
          <p className="text-sm text-muted mt-1">
            Review past interviews, select any two sessions to compare side by side, or repeat a similar interview.
          </p>
        </div>
        <Link href="/interviews">
          <Button>New Interview</Button>
        </Link>
      </div>

      {/* Side-by-Side Comparison */}
      {compared.length === 2 && (
        <Card className="p-5 border-indigo-500/35 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <GitCompare className="h-4 w-4 text-cyan-400" /> Side-by-Side Session Comparison
            </h2>
            <Button size="sm" variant="ghost" onClick={() => setCompareIds([])}>
              Clear
            </Button>
          </div>
          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            {compared.map((c) => (
              <div key={c.id} className="rounded-xl bg-slate-100 dark:bg-slate-900 p-4 space-y-2">
                <p className="font-semibold truncate">{c.title}</p>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge tone="indigo">Overall: {c.report?.overallScore ?? "—"}</Badge>
                  <Badge tone="cyan">Technical: {c.report?.technicalScore ?? "—"}</Badge>
                  <Badge tone="emerald">Comm: {c.report?.communicationScore ?? "—"}</Badge>
                </div>
                <p className="text-xs text-muted">
                  Weak Topics: {(c.report?.weakTopics ?? []).join(", ") || "None flagged"}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {sessions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No interview history yet"
          description="Your completed and in-progress interview sessions will appear here."
          action={
            <Link href="/interviews">
              <Button>Start First Interview</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const isSelected = compareIds.includes(s.id);
            return (
              <Card key={s.id} className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="indigo">{s.mode.replace(/_/g, " ")}</Badge>
                    <Badge>{s.personality}</Badge>
                    <Badge>{s.difficulty}</Badge>
                    {s.isDemo && <Badge tone="amber">Demo</Badge>}
                  </div>
                  <h2 className="font-semibold text-base truncate">{s.title}</h2>
                  <p className="text-xs text-muted">
                    {new Date(s.createdAt).toLocaleDateString()} • Duration: {formatDuration(s.durationSeconds)} • Status: {s.status}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {s.report && (
                    <Badge tone="emerald" className="text-sm px-3 py-1">
                      {s.report.overallScore}/100
                    </Badge>
                  )}
                  <Button
                    size="sm"
                    variant={isSelected ? "primary" : "outline"}
                    onClick={() => toggleCompare(s.id)}
                  >
                    <GitCompare className="h-3.5 w-3.5" /> {isSelected ? "Selected" : "Compare"}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => repeatInterview(s)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Repeat
                  </Button>
                  <Link href={s.report ? `/reports/${s.report.id}` : `/interviews/${s.id}`}>
                    <Button size="sm">
                      {s.report ? "Report" : "Resume"} <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <button
                    onClick={() => deleteSession(s.id)}
                    className="p-2 rounded-lg text-muted hover:text-rose-400 cursor-pointer"
                    title="Delete session"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
