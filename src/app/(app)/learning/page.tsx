"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Sparkles,
  BookmarkPlus,
  Trash2,
  AlertTriangle,
  GraduationCap,
} from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";

const CURATED_TOPICS = [
  { category: "DSA", topic: "Arrays & HashMaps", q: "When do you prefer a HashMap over sorting + Two Pointers?" },
  { category: "OOP", topic: "Encapsulation & Polymorphism", q: "How does runtime polymorphism work via vtables or dynamic dispatch?" },
  { category: "DBMS", topic: "Transactions & Indexing", q: "Why can adding too many B-Tree indexes slow down write-heavy workloads?" },
  { category: "OS", topic: "Processes, Threads & Deadlocks", q: "Explain the 4 Coffman conditions for deadlock and how to break one." },
  { category: "CN", topic: "TCP, HTTP & TLS", q: "Walk through everything that happens during a TLS handshake over TCP." },
  { category: "HR", topic: "STAR Conflict Resolution", q: "Tell me about a time you disagreed with a teammate on a technical decision." },
];

export default function LearningCentrePage() {
  const [recommendations, setRecommendations] = useState<
    Array<{ id: string; topic: string; category: string; priority: string; reason: string; actionItems: string[]; completed: boolean }>
  >([]);
  const [savedQuestions, setSavedQuestions] = useState<
    Array<{ id: string; category: string; topic: string; question: string; aiGuidance: string | null; isMistake: boolean }>
  >([]);
  const [weakTopics, setWeakTopics] = useState<string[]>([]);
  const [dailyGoal, setDailyGoal] = useState(30);
  const [loading, setLoading] = useState(true);

  // Learning Mode AI Coach (separate from strict interview mode!)
  const [coachCategory, setCoachCategory] = useState("TECHNICAL");
  const [coachTopic, setCoachTopic] = useState("OOP");
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachNotes, setCoachNotes] = useState("");
  const [coachAnswer, setCoachAnswer] = useState<string | null>(null);
  const [coaching, setCoaching] = useState(false);
  const [coachError, setCoachError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/learning");
      if (res.ok) {
        const d = await res.json();
        setRecommendations(d.recommendations ?? []);
        setSavedQuestions(d.savedQuestions ?? []);
        setWeakTopics(d.weakTopics ?? []);
        setDailyGoal(d.dailyGoalMinutes ?? 30);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggleRec(id: string, completed: boolean) {
    await fetch("/api/learning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_rec", recommendationId: id, completed }),
    });
    await load();
  }

  async function saveQuestion(category: string, topic: string, question: string) {
    await fetch("/api/learning", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", category, topic, question }),
    });
    await load();
  }

  async function deleteQuestion(id: string) {
    await fetch(`/api/learning?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  async function askCoach(e: React.FormEvent) {
    e.preventDefault();
    if (!coachQuestion.trim()) return;
    setCoaching(true);
    setCoachError(null);
    setCoachAnswer(null);
    try {
      const res = await fetch("/api/learning", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "coach",
          category: coachCategory,
          topic: coachTopic,
          question: coachQuestion,
          userNotes: coachNotes,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setCoachError(d.message || d.error || "Coach unavailable.");
        return;
      }
      setCoachAnswer(d.guidance);
    } finally {
      setCoaching(false);
    }
  }

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <BookOpen className="h-7 w-7 text-cyan-400" /> Personalized Learning Centre
          </h1>
          <p className="text-sm text-muted mt-1">
            Targeted study plans, past interview mistakes, and guided Learning Mode coaching (separate from strict interview simulations).
          </p>
        </div>
        <Badge tone="emerald">Daily Practice Goal: {dailyGoal} mins</Badge>
      </div>

      {weakTopics.length > 0 && (
        <Card className="p-4 flex flex-wrap items-center gap-2 border-amber-500/25">
          <span className="text-xs font-semibold flex items-center gap-1.5 text-amber-400">
            <AlertTriangle className="h-4 w-4" /> Weak Topics From Recent Reports:
          </span>
          {weakTopics.map((t) => (
            <Badge key={t} tone="amber">{t}</Badge>
          ))}
        </Card>
      )}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Guided Learning Mode AI Mentor */}
        <Card className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-indigo-400" /> Learning Mode AI Coach
            </h2>
            <Badge tone="cyan">Hints &amp; Explanations Enabled</Badge>
          </div>
          {coachError && (
            <AlertBanner
              tone="warning"
              message={coachError}
              action={
                <Link href="/settings/api-keys">
                  <Button size="sm">Configure API Key</Button>
                </Link>
              }
            />
          )}
          <form onSubmit={askCoach} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <select
                value={coachCategory}
                onChange={(e) => setCoachCategory(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090e1a] px-3 py-2 text-xs font-medium"
              >
                <option value="DSA">DSA</option>
                <option value="TECHNICAL">Core CS / Technical</option>
                <option value="PROJECT">Project Explanation</option>
                <option value="HR">HR &amp; Behavioural</option>
                <option value="COMMUNICATION">Communication</option>
              </select>
              <Input
                placeholder="Topic (e.g. DBMS Indexing)"
                value={coachTopic}
                onChange={(e) => setCoachTopic(e.target.value)}
              />
            </div>
            <Textarea
              rows={2}
              placeholder="Enter any interview question or concept you want guided hints & structure for..."
              value={coachQuestion}
              onChange={(e) => setCoachQuestion(e.target.value)}
              required
            />
            <Textarea
              rows={2}
              placeholder="Your draft answer or where you got stuck (optional)..."
              value={coachNotes}
              onChange={(e) => setCoachNotes(e.target.value)}
            />
            <Button type="submit" disabled={coaching}>
              <Sparkles className="h-4 w-4" /> {coaching ? "Generating Guidance..." : "Get Hints & Explanation"}
            </Button>
          </form>

          {coachAnswer && (
            <div className="rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-indigo-500/30 p-4 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
              {coachAnswer}
            </div>
          )}
        </Card>

        {/* Personalized Recommendations */}
        <Card className="lg:col-span-6 p-6 space-y-4">
          <h2 className="font-semibold text-base">Recommended Action Plan ({recommendations.length})</h2>
          {recommendations.length === 0 ? (
            <p className="text-sm text-muted">
              Complete an AI interview to receive personalized weak-topic study tasks here.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className={`rounded-xl border p-3.5 space-y-1.5 ${
                    rec.completed
                      ? "border-emerald-500/30 bg-emerald-500/5 opacity-75"
                      : "border-slate-200 dark:border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      onClick={() => toggleRec(rec.id, !rec.completed)}
                      className="flex items-center gap-2 text-left font-medium text-sm cursor-pointer"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          rec.completed ? "text-emerald-400" : "text-slate-500"
                        }`}
                      />
                      <span className={rec.completed ? "line-through" : ""}>{rec.topic}</span>
                    </button>
                    <Badge tone={rec.priority === "HIGH" ? "rose" : "indigo"}>{rec.category}</Badge>
                  </div>
                  <p className="text-xs text-muted pl-6">{rec.reason}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Curated Core CS / HR Practice + Saved Bank */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-3">
          <h2 className="font-semibold text-base">Core CS, DSA &amp; HR Practice Prompts</h2>
          <div className="space-y-2.5">
            {CURATED_TOPICS.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone="indigo">{item.category}</Badge>
                    <span className="text-xs font-medium text-muted">{item.topic}</span>
                  </div>
                  <p className="text-sm">{item.q}</p>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setCoachCategory(item.category);
                      setCoachTopic(item.topic);
                      setCoachQuestion(item.q);
                    }}
                  >
                    Coach
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => saveQuestion(item.category, item.topic, item.q)}
                    title="Save question"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-3">
          <h2 className="font-semibold text-base">Saved Questions &amp; Past Mistakes ({savedQuestions.length})</h2>
          {savedQuestions.length === 0 ? (
            <p className="text-sm text-muted">
              Save practice questions or complete interviews so flagged weak answers are captured here for revision.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {savedQuestions.map((sq) => (
                <div key={sq.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge tone={sq.isMistake ? "rose" : "cyan"}>
                        {sq.isMistake ? "Past Mistake" : sq.category}
                      </Badge>
                      <span className="text-xs text-muted">{sq.topic}</span>
                    </div>
                    <button
                      onClick={() => deleteQuestion(sq.id)}
                      className="text-muted hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-sm font-medium">{sq.question}</p>
                  {sq.aiGuidance && <p className="text-xs text-muted">{sq.aiGuidance}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
