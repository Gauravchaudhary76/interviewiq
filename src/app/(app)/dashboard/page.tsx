"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Play,
  Plus,
  TrendingUp,
  Target,
  Code2,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Database,
  ArrowRight,
  Clock,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  ScoreRing,
  Skeleton,
} from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";

interface DashboardData {
  user: {
    name: string;
    targetRole: string;
    dailyGoalMinutes: number;
  };
  hasDemoData: boolean;
  metrics: {
    overallReadiness: number | null;
    totalCompleted: number;
    avgPerformance: number | null;
    avgTechnical: number | null;
    avgCommunication: number | null;
    dsaPerformance: number | null;
    dsaSolvedCount: number;
    dsaTotalSubmissions: number;
  };
  continueSession: {
    id: string;
    title: string;
    mode: string;
    status: string;
  } | null;
  recentSessions: Array<{
    id: string;
    title: string;
    mode: string;
    personality: string;
    status: string;
    isDemo: boolean;
    durationSeconds: number;
    createdAt: string;
    report?: { id: string; overallScore: number } | null;
  }>;
  weeklyActivity: Array<{ day: string; interviews: number; minutes: number }>;
  skillTrend: Array<{
    date: string;
    overall: number;
    technical: number;
    communication: number;
  }>;
  weakestAreas: Array<{ topic: string; count: number }>;
  recommendations: Array<{
    id: string;
    topic: string;
    category: string;
    priority: string;
    reason: string;
  }>;
  coachInsight?: {
    coachSummary: string | null;
    smartNextActivity?: {
      recommendedMode?: string;
      title?: string;
      reason?: string;
    };
    improvingTopics?: string[];
  } | null;
}

interface IntegrationStatus {
  ai: { configured: boolean; provider: string | null; model: string | null };
  database: { mode: string };
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [status, setStatus] = useState<IntegrationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [demoBusy, setDemoBusy] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [dashRes, statRes] = await Promise.all([
        fetch("/api/dashboard"),
        fetch("/api/config/status"),
      ]);
      if (dashRes.ok) setData(await dashRes.json());
      if (statRes.ok) setStatus(await statRes.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleDemoAction(action: "seed_demo" | "clear_demo") {
    setDemoBusy(true);
    try {
      await fetch("/api/dashboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      await loadAll();
    } finally {
      setDemoBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid lg:grid-cols-2 gap-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  const m = data?.metrics;

  return (
    <div className="space-y-6">
      {/* Header + Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Welcome back, {data?.user.name ?? "Candidate"}
            </h1>
            {data?.hasDemoData && (
              <Badge tone="amber">Includes Demonstration Data</Badge>
            )}
          </div>
          <p className="text-sm text-muted mt-1">
            Target Role: <span className="font-medium text-slate-900 dark:text-slate-200">{data?.user.targetRole}</span> • Daily Goal:{" "}
            {data?.user.dailyGoalMinutes ?? 30} mins
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data?.continueSession && (
            <Button
              variant="outline"
              onClick={() => router.push(`/interviews/${data.continueSession!.id}`)}
            >
              <Play className="h-4 w-4 text-emerald-400" /> Continue Previous Interview
            </Button>
          )}
          <Link href="/interviews">
            <Button>
              <Plus className="h-4 w-4" /> Start New Interview
            </Button>
          </Link>
        </div>
      </div>

      {/* Real Integration Status Alert */}
      {status && !status.ai.configured && (
        <AlertBanner
          tone="warning"
          title="AI Provider Not Configured"
          message="Connect a Gemini, OpenAI, Anthropic, or OpenAI-compatible API key to power resume analysis and live AI interviews."
          action={
            <Link href="/settings/api-keys">
              <Button size="sm" variant="secondary">
                Configure API Key
              </Button>
            </Link>
          }
        />
      )}

      {data?.hasDemoData && (
        <AlertBanner
          tone="info"
          title="Demonstration Dataset Active"
          message="Sample sessions labeled [Demo] are included below so you can inspect charts and reports before completing real interviews."
          action={
            <Button
              size="sm"
              variant="outline"
              disabled={demoBusy}
              onClick={() => handleDemoAction("clear_demo")}
            >
              Clear Demo Data
            </Button>
          }
        />
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-muted font-medium">Interview Readiness</p>
            <p className="text-2xl font-bold mt-1">
              {m?.overallReadiness !== null && m?.overallReadiness !== undefined
                ? `${m.overallReadiness}/100`
                : "No data"}
            </p>
            <p className="text-[11px] text-muted mt-1">From completed reports</p>
          </div>
          <ScoreRing score={m?.overallReadiness ?? null} size={64} strokeWidth={6} />
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Interviews Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold">{m?.totalCompleted ?? 0}</p>
          <p className="text-xs text-muted">
            Avg Score: {m?.avgPerformance !== null && m?.avgPerformance !== undefined ? `${m.avgPerformance}%` : "—"}
          </p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Technical Knowledge</span>
            <Target className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold">
            {m?.avgTechnical !== null && m?.avgTechnical !== undefined ? `${m.avgTechnical}%` : "—"}
          </p>
          <p className="text-xs text-muted">Concept depth &amp; accuracy</p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>Communication</span>
            <MessageSquare className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="text-2xl font-bold">
            {m?.avgCommunication !== null && m?.avgCommunication !== undefined ? `${m.avgCommunication}%` : "—"}
          </p>
          <p className="text-xs text-muted">Clarity, structure &amp; pace</p>
        </Card>

        <Card className="p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>DSA Performance</span>
            <Code2 className="h-4 w-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold">
            {m?.dsaPerformance !== null && m?.dsaPerformance !== undefined ? `${m.dsaPerformance}%` : "—"}
          </p>
          <p className="text-xs text-muted">
            {m?.dsaSolvedCount ?? 0}/{m?.dsaTotalSubmissions ?? 0} submissions passed
          </p>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-400" /> Skill Progression Over Time
              </h2>
              <p className="text-xs text-muted">Overall, technical &amp; communication scores per session</p>
            </div>
            <Badge>{data?.skillTrend.length ?? 0} sessions</Badge>
          </div>
          {data && data.skillTrend.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.skillTrend}>
                  <defs>
                    <linearGradient id="ovGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0c1222",
                      borderColor: "#1e293b",
                      borderRadius: "12px",
                      fontSize: "12px",
                    }}
                  />
                  <Area type="monotone" dataKey="overall" name="Overall" stroke="#6366f1" fill="url(#ovGrad)" strokeWidth={2} />
                  <Area type="monotone" dataKey="technical" name="Technical" stroke="#22d3ee" fill="none" strokeWidth={2} />
                  <Area type="monotone" dataKey="communication" name="Communication" stroke="#10b981" fill="none" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <p className="text-sm text-muted">
                No completed interviews yet. Complete your first AI interview or load the labeled demonstration dataset to preview charts.
              </p>
              <div className="flex gap-2">
                <Link href="/interviews">
                  <Button size="sm">Start Interview</Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={demoBusy}
                  onClick={() => handleDemoAction("seed_demo")}
                >
                  <Database className="h-3.5 w-3.5" /> Load Demo Data
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-cyan-400" /> Weekly Preparation Activity
              </h2>
              <p className="text-xs text-muted">Practice minutes logged over the last 7 days</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.weeklyActivity ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0c1222",
                    borderColor: "#1e293b",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="minutes" name="Minutes" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Bottom Grid: Recent Sessions, Weakest Areas, Recommendations */}
      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Weakest Technical Areas</h2>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          {data && data.weakestAreas.length > 0 ? (
            <div className="space-y-2.5">
              {data.weakestAreas.map((w) => (
                <div
                  key={w.topic}
                  className="flex items-center justify-between rounded-xl bg-slate-100/80 dark:bg-slate-900/80 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium truncate">{w.topic}</span>
                  <Badge tone="amber">{w.count}x flagged</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">
              Weak areas will populate automatically from evidence in your completed interview reports.
            </p>
          )}
        </Card>

        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Recommended Practice</h2>
            <Sparkles className="h-4 w-4 text-indigo-400" />
          </div>
          {data?.coachInsight?.smartNextActivity?.title && (
            <Link
              href="/learning"
              className="block rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 space-y-1 hover:border-indigo-400 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                  AI Coach Pick
                </span>
                <Badge tone="cyan">
                  {data.coachInsight.smartNextActivity.recommendedMode?.replace(/_/g, " ")}
                </Badge>
              </div>
              <p className="text-sm font-semibold">{data.coachInsight.smartNextActivity.title}</p>
              <p className="text-xs text-muted line-clamp-2">
                {data.coachInsight.smartNextActivity.reason}
              </p>
            </Link>
          )}
          {data && data.recommendations.length > 0 ? (
            <div className="space-y-2.5">
              {data.recommendations.slice(0, 4).map((rec) => (
                <Link
                  key={rec.id}
                  href="/learning"
                  className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/40 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{rec.topic}</span>
                    <Badge tone={rec.priority === "HIGH" ? "rose" : "indigo"}>{rec.category}</Badge>
                  </div>
                  <p className="text-xs text-muted mt-1 line-clamp-1">{rec.reason}</p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="space-y-3 text-sm text-muted">
              <p>Start with one of these core practice tracks:</p>
              <div className="grid gap-2">
                <Link href="/resume" className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/40 flex items-center justify-between">
                  <span>Analyze your Resume</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/dsa" className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/40 flex items-center justify-between">
                  <span>Solve Two Sum in DSA Arena</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}
        </Card>

        <Card className="p-5 sm:p-6 space-y-4 lg:col-span-1">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base">Recent Interview Sessions</h2>
            <Link href="/history" className="text-xs text-indigo-400 hover:underline">
              View all
            </Link>
          </div>
          {data && data.recentSessions.length > 0 ? (
            <div className="space-y-2.5">
              {data.recentSessions.map((s) => (
                <Link
                  key={s.id}
                  href={s.report ? `/reports/${s.report.id}` : `/interviews/${s.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/40 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.title}</p>
                    <p className="text-xs text-muted">
                      {s.mode.replace(/_/g, " ")} • {formatDuration(s.durationSeconds)}
                    </p>
                  </div>
                  <Badge tone={s.report ? "emerald" : "default"}>
                    {s.report ? `${s.report.overallScore}/100` : s.status}
                  </Badge>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Sparkles}
              title="No sessions yet"
              description="Launch your first AI interview or upload a resume to begin."
            />
          )}
        </Card>
      </div>
    </div>
  );
}
