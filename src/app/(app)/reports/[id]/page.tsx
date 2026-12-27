"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from "recharts";
import {
  BarChart3,
  Video,
  CheckCircle2,
  AlertTriangle,
  MessageSquare,
  Eye,
  CalendarDays,
  ArrowLeft,
} from "lucide-react";
import { Badge, Button, Card, ScoreRing, Skeleton } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";

interface DetailedReport {
  id: string;
  overallScore: number;
  readinessScore: number;
  technicalScore: number;
  problemSolvingScore: number;
  communicationScore: number;
  answerAccuracyScore: number;
  codeQualityScore: number | null;
  presentationScore: number | null;
  interviewerReview: string;
  technicalBreakdown: {
    correctAnswers?: string[];
    partiallyCorrectAnswers?: string[];
    incorrectAnswers?: string[];
    weakConcepts?: string[];
    codingMistakes?: string[];
    optimisationAbility?: string;
    complexityAnalysis?: string;
    recommendedTopics?: string[];
  };
  communicationMetrics: {
    speakingClarity?: string;
    answerStructure?: string;
    answerRelevance?: string;
    explanationQuality?: string;
    recommendations?: string[];
    speechSummary?: {
      averageWpm?: number | null;
      totalFillerWords?: number;
    };
  };
  presentationMetrics: {
    cameraFacingSummary?: string;
    postureSummary?: string;
    movementSummary?: string;
    limitationsNote?: string;
    suggestions?: string[];
  };
  evidenceItems: Array<{
    category: string;
    claim: string;
    evidence: string;
    impact: "STRENGTH" | "GAP" | "NEUTRAL";
  }>;
  timelineMarkers: Array<{
    timestampSec: number;
    label: string;
    sentiment: "positive" | "neutral" | "warning";
    detail: string;
  }>;
  improvementPlan: Array<{
    day: string;
    focus: string;
    tasks: string[];
    category: string;
  }>;
  weakTopics: string[];
  session: {
    id: string;
    title: string;
    mode: string;
    personality: string;
    durationSeconds: number;
    isDemo: boolean;
  };
}

interface LongTermContext {
  completedInterviewsCount: number;
  scoreDelta: number | null;
  recurringMistakes: Array<{ topic: string; count: number }>;
  weakTopics: Array<{ topic: string; occurrences: number }>;
  improvingTopics: string[];
  coachSummary: string | null;
}

export default function PerformanceReportDetailPage() {
  const params = useParams<{ id: string }>();
  const [report, setReport] = useState<DetailedReport | null>(null);
  const [longTerm, setLongTerm] = useState<LongTermContext | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/reports/${params.id}`)
      .then((r) => r.json())
      .then((d) => {
        setReport(d.report ?? null);
        setLongTerm(d.longTermContext ?? null);
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) return <Skeleton className="h-[80vh]" />;
  if (!report) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="font-semibold">Report not found</p>
        <Link href="/reports">
          <Button variant="outline">Back to Reports</Button>
        </Link>
      </Card>
    );
  }

  const radarData = [
    { metric: "Technical", score: report.technicalScore },
    { metric: "Problem Solving", score: report.problemSolvingScore },
    { metric: "Communication", score: report.communicationScore },
    { metric: "Accuracy", score: report.answerAccuracyScore },
    { metric: "Readiness", score: report.readinessScore },
    ...(report.codeQualityScore !== null
      ? [{ metric: "Code Quality", score: report.codeQualityScore }]
      : []),
  ];

  const tb = report.technicalBreakdown ?? {};
  const cm = report.communicationMetrics ?? {};
  const pm = report.presentationMetrics ?? {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link href="/reports" className="text-xs text-muted hover:text-indigo-400 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> All Reports
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">{report.session.title}</h1>
            {report.session.isDemo && <Badge tone="amber">Demonstration Data</Badge>}
          </div>
          <p className="text-xs text-muted">
            {report.session.mode.replace(/_/g, " ")} • {report.session.personality} •{" "}
            {formatDuration(report.session.durationSeconds)}
          </p>
        </div>

        <Link href={`/replay/${report.session.id}`}>
          <Button variant="outline">
            <Video className="h-4 w-4 text-cyan-400" /> Open Interview Replay
          </Button>
        </Link>
      </div>

      {/* Top Score Rings + Radar */}
      <div className="grid lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-5">
          <h2 className="font-semibold text-base flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-indigo-400" /> Overall Assessment
          </h2>
          <div className="flex flex-wrap items-center justify-around gap-4 py-2">
            <ScoreRing score={report.overallScore} size={98} label="Overall" />
            <ScoreRing score={report.readinessScore} size={86} label="Readiness" />
            <ScoreRing score={report.technicalScore} size={86} label="Technical" />
            <ScoreRing score={report.problemSolvingScore} size={86} label="Problem Solving" />
            <ScoreRing score={report.communicationScore} size={86} label="Communication" />
          </div>
          <div className="rounded-xl bg-slate-100 dark:bg-slate-900/80 p-4 border border-slate-200 dark:border-slate-800">
            <p className="text-xs uppercase tracking-wider font-semibold text-indigo-400 mb-1">
              AI Interviewer Review
            </p>
            <p className="text-sm leading-relaxed">{report.interviewerReview}</p>
          </div>
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-2">
          <h2 className="font-semibold text-base">Competency Radar</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="rgba(148,163,184,0.2)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Tooltip />
                <Radar
                  dataKey="score"
                  stroke="#6366f1"
                  fill="#6366f1"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Evidence-Based Citations */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-base">Evidence-Based Scoring Log</h2>
        {report.evidenceItems?.length ? (
          <div className="grid md:grid-cols-2 gap-3">
            {report.evidenceItems.map((ev, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <Badge tone="indigo">{ev.category}</Badge>
                  <Badge
                    tone={
                      ev.impact === "STRENGTH"
                        ? "emerald"
                        : ev.impact === "GAP"
                          ? "rose"
                          : "default"
                    }
                  >
                    {ev.impact}
                  </Badge>
                </div>
                <p className="text-sm font-medium">{ev.claim}</p>
                <p className="text-xs text-muted italic">Evidence: &ldquo;{ev.evidence}&rdquo;</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">No transcript evidence items recorded.</p>
        )}
      </Card>

      {/* Technical + Communication + Presentation */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Technical Report
          </h3>
          <div className="space-y-2 text-xs">
            <p className="font-semibold text-emerald-400">Strengths / Correct:</p>
            <ul className="space-y-1 text-muted">
              {(tb.correctAnswers ?? []).map((x, i) => (
                <li key={i}>• {x}</li>
              ))}
            </ul>
            <p className="font-semibold text-amber-400 pt-2">Weak / Partial Concepts:</p>
            <ul className="space-y-1 text-muted">
              {[...(tb.weakConcepts ?? []), ...(tb.incorrectAnswers ?? [])].map((x, i) => (
                <li key={i}>• {x}</li>
              ))}
            </ul>
            {tb.complexityAnalysis && (
              <p className="pt-2 text-slate-300">Complexity: {tb.complexityAnalysis}</p>
            )}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-cyan-400" /> Communication Report
          </h3>
          <div className="flex flex-wrap gap-2">
            {cm.speechSummary?.averageWpm && (
              <Badge tone="cyan">{cm.speechSummary.averageWpm} WPM</Badge>
            )}
            {cm.speechSummary?.totalFillerWords !== undefined && (
              <Badge tone={cm.speechSummary.totalFillerWords > 5 ? "amber" : "emerald"}>
                {cm.speechSummary.totalFillerWords} filler words
              </Badge>
            )}
          </div>
          <div className="space-y-2 text-xs text-muted">
            {cm.speakingClarity && <p><strong className="text-slate-200">Clarity:</strong> {cm.speakingClarity}</p>}
            {cm.answerStructure && <p><strong className="text-slate-200">Structure:</strong> {cm.answerStructure}</p>}
            {(cm.recommendations ?? []).map((rec, i) => (
              <p key={i} className="text-indigo-300">→ {rec}</p>
            ))}
          </div>
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <Eye className="h-4 w-4 text-indigo-400" /> Observable Presentation
          </h3>
          <div className="space-y-2 text-xs text-muted">
            {pm.cameraFacingSummary && <p><strong className="text-slate-200">Framing:</strong> {pm.cameraFacingSummary}</p>}
            {pm.postureSummary && <p><strong className="text-slate-200">Posture:</strong> {pm.postureSummary}</p>}
            {pm.movementSummary && <p><strong className="text-slate-200">Movement:</strong> {pm.movementSummary}</p>}
            {pm.limitationsNote && (
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 p-2.5 text-[11px] text-amber-200 flex gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{pm.limitationsNote}</span>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Timeline Markers + 6-Day Roadmap */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h3 className="font-semibold text-base">Interview Timeline Markers</h3>
          {(report.timelineMarkers ?? []).length === 0 ? (
            <p className="text-xs text-muted">No timeline markers generated.</p>
          ) : (
            <div className="space-y-2">
              {report.timelineMarkers.map((m, i) => (
                <Link
                  key={i}
                  href={`/replay/${report.session.id}?t=${m.timestampSec}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/40 transition"
                >
                  <div>
                    <p className="text-sm font-medium">{m.label}</p>
                    <p className="text-xs text-muted">{m.detail}</p>
                  </div>
                  <Badge
                    tone={
                      m.sentiment === "positive"
                        ? "emerald"
                        : m.sentiment === "warning"
                          ? "amber"
                          : "default"
                    }
                  >
                    {formatDuration(m.timestampSec)}
                  </Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-3">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-emerald-400" /> Personalized Improvement Plan
          </h3>
          <div className="space-y-2.5">
            {(report.improvementPlan ?? []).map((step, i) => (
              <div key={i} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {step.day}: {step.focus}
                  </span>
                  <Badge tone="indigo">{step.category}</Badge>
                </div>
                <ul className="text-xs text-muted space-y-0.5">
                  {step.tasks.map((t, ti) => (
                    <li key={ti}>• {t}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {longTerm && (
        <Card className="p-6 space-y-4 border-indigo-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-base">Long-Term Weakness &amp; Improvement Context</h3>
              <p className="text-xs text-muted">
                Aggregated across {longTerm.completedInterviewsCount} completed interview(s)
              </p>
            </div>
            <Link href="/learning">
              <Button size="sm" variant="outline">Open AI Coach &amp; Roadmap</Button>
            </Link>
          </div>
          {longTerm.coachSummary && (
            <p className="text-sm text-muted leading-relaxed">{longTerm.coachSummary}</p>
          )}
          <div className="grid sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-slate-100 dark:bg-slate-900/70 p-3 space-y-1">
              <p className="font-semibold text-rose-400">Most Frequent Mistakes</p>
              {longTerm.recurringMistakes.length === 0 ? (
                <p className="text-muted">None recurring yet.</p>
              ) : (
                longTerm.recurringMistakes.slice(0, 3).map((m) => (
                  <p key={m.topic}>{m.topic} ({m.count}x)</p>
                ))
              )}
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-900/70 p-3 space-y-1">
              <p className="font-semibold text-emerald-400">Topics Showing Improvement</p>
              {longTerm.improvingTopics.length === 0 ? (
                <p className="text-muted">Needs 2+ interviews to compare.</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {longTerm.improvingTopics.map((t) => (
                    <Badge key={t} tone="emerald">{t}</Badge>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-xl bg-slate-100 dark:bg-slate-900/70 p-3 space-y-1">
              <p className="font-semibold text-amber-400">Persistent Weak Areas</p>
              {longTerm.weakTopics.length === 0 ? (
                <p className="text-muted">No persistent weak areas.</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {longTerm.weakTopics.slice(0, 4).map((w) => (
                    <Badge key={w.topic} tone="amber">{w.topic} ({w.occurrences}x)</Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
