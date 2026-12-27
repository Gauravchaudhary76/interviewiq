"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3, ArrowRight, Video, Clock } from "lucide-react";
import { Badge, Button, Card, EmptyState, ScoreRing, Skeleton } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";

interface ReportItem {
  id: string;
  overallScore: number;
  technicalScore: number;
  communicationScore: number;
  readinessScore: number;
  weakTopics: string[];
  createdAt: string;
  session: {
    id: string;
    title: string;
    mode: string;
    personality: string;
    durationSeconds: number;
    isDemo: boolean;
    recording: { id: string } | null;
  };
}

export default function ReportsListPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports")
      .then((r) => r.json())
      .then((d) => setReports(d.reports ?? []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <BarChart3 className="h-7 w-7 text-indigo-400" /> AI Performance Reports
        </h1>
        <p className="text-sm text-muted mt-1">
          Evidence-based scoring, transcript citations, communication telemetry, and personalized improvement plans.
        </p>
      </div>

      {reports.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No performance reports yet"
          description="Complete an AI mock interview to generate a detailed evidence-backed performance report."
          action={
            <Link href="/interviews">
              <Button>Start an Interview</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {reports.map((r) => (
            <Card key={r.id} className="p-5 flex items-center justify-between gap-4 hover:border-indigo-500/40 transition">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="indigo">{r.session.mode.replace(/_/g, " ")}</Badge>
                  <Badge>{r.session.personality}</Badge>
                  {r.session.isDemo && <Badge tone="amber">Demo</Badge>}
                </div>
                <h2 className="font-semibold text-base truncate">{r.session.title}</h2>
                <div className="flex flex-wrap gap-3 text-xs text-muted">
                  <span>Tech: {r.technicalScore}%</span>
                  <span>Comm: {r.communicationScore}%</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {formatDuration(r.session.durationSeconds)}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Link href={`/reports/${r.id}`}>
                    <Button size="sm">
                      Open Report <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link href={`/replay/${r.session.id}`}>
                    <Button size="sm" variant="outline">
                      <Video className="h-3.5 w-3.5" /> Replay
                    </Button>
                  </Link>
                </div>
              </div>
              <ScoreRing score={r.overallScore} size={82} label="Overall" />
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
