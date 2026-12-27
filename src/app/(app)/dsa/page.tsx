"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Code2, CheckCircle2, ArrowRight, Filter } from "lucide-react";
import { Badge, Button, Card, Skeleton } from "@/components/ui/primitives";

interface ProblemSummary {
  id: string;
  slug: string;
  title: string;
  topic: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  expectedTime: string;
  expectedSpace: string;
  latestStatus: string | null;
}

export default function DsaLibraryPage() {
  const [topics, setTopics] = useState<string[]>([]);
  const [problems, setProblems] = useState<ProblemSummary[]>([]);
  const [topic, setTopic] = useState("ALL");
  const [difficulty, setDifficulty] = useState("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (topic !== "ALL") params.set("topic", topic);
    if (difficulty !== "ALL") params.set("difficulty", difficulty);

    fetch(`/api/dsa/problems?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setTopics(d.topics ?? []);
        setProblems(d.problems ?? []);
      })
      .finally(() => setLoading(false));
  }, [topic, difficulty]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <Code2 className="h-7 w-7 text-emerald-400" /> DSA Coding Arena
          </h1>
          <p className="text-sm text-muted mt-1">
            18 structured topics across Python, JavaScript, Java, and C++ with isolated execution and a live AI coding interviewer.
          </p>
        </div>
      </div>

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-muted font-medium">
          <Filter className="h-3.5 w-3.5" /> Filter:
        </div>
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All 18 DSA Topics</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2 text-xs font-medium"
        >
          <option value="ALL">All Difficulties</option>
          <option value="EASY">Easy</option>
          <option value="MEDIUM">Medium</option>
          <option value="HARD">Hard</option>
        </select>

        <span className="ml-auto text-xs text-muted">{problems.length} problems</span>
      </Card>

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {problems.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col justify-between gap-4 hover:border-indigo-500/40 transition">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="indigo">{p.topic}</Badge>
                  <Badge
                    tone={
                      p.difficulty === "HARD"
                        ? "rose"
                        : p.difficulty === "EASY"
                          ? "emerald"
                          : "amber"
                    }
                  >
                    {p.difficulty}
                  </Badge>
                </div>
                <h2 className="font-semibold text-base flex items-center gap-2">
                  {p.title}
                  {p.latestStatus === "PASSED" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  )}
                </h2>
                <p className="text-xs text-muted font-mono">
                  Target: {p.expectedTime} time • {p.expectedSpace} space
                </p>
              </div>
              <Link href={`/dsa/${p.slug}`}>
                <Button variant="secondary" size="sm" className="w-full">
                  Launch Coding Interview <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
