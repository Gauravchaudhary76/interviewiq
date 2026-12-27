"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Mic,
  Play,
  Sliders,
  Briefcase,
  Code2,
  FileText,
  Layers,
  Users,
  Cpu,
  GraduationCap,
} from "lucide-react";
import { AlertBanner, Badge, Button, Card, Input, Textarea } from "@/components/ui/primitives";

const MODES = [
  { id: "TECHNICAL", label: "Technical Interview", desc: "OOP, DBMS, OS, CN, languages & engineering scenarios", icon: Cpu },
  { id: "RESUME", label: "Resume-Based", desc: "Tailored questions anchored strictly in your resume", icon: FileText },
  { id: "PROJECT_DEEP_DIVE", label: "Project Deep-Dive", desc: "Architecture, DB schema, bugs & trade-offs", icon: Layers },
  { id: "HR", label: "HR & Behavioural", desc: "STAR-based teamwork, conflict, ownership & goals", icon: Users },
  { id: "DSA", label: "DSA Coding Interview", desc: "Live coding IDE + Socratic AI interviewer", icon: Code2 },
  { id: "SYSTEM_DESIGN", label: "System Design", desc: "Interactive whiteboard + scalability & trade-offs", icon: Briefcase },
  { id: "CUSTOM", label: "Custom Interview", desc: "Pick your own topics, duration & difficulty", icon: Sliders },
] as const;

export default function InterviewsSetupPage() {
  const router = useRouter();
  const [resumes, setResumes] = useState<Array<{ id: string; fileName: string; targetCompany: string | null }>>([]);
  const [githubRepos, setGithubRepos] = useState<Array<{ id: string; fullName: string; primaryLanguage: string | null }>>([]);
  const [problems, setProblems] = useState<Array<{ id: string; title: string; topic: string; difficulty: string }>>([]);
  const [sessions, setSessions] = useState<Array<{ id: string; title: string; mode: string; status: string; createdAt: string }>>([]);

  const [mode, setMode] = useState<string>("TECHNICAL");
  const [personality, setPersonality] = useState<"FRIENDLY" | "PROFESSIONAL" | "STRICT">("PROFESSIONAL");
  const [difficulty, setDifficulty] = useState<"EASY" | "MEDIUM" | "HARD" | "ADAPTIVE">("ADAPTIVE");
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [targetCompany, setTargetCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [customTopics, setCustomTopics] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [githubRepoId, setGithubRepoId] = useState("");
  const [codingProblemId, setCodingProblemId] = useState("");
  const [learningMode, setLearningMode] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/resumes").then((r) => (r.ok ? r.json() : { resumes: [] })),
      fetch("/api/github").then((r) => (r.ok ? r.json() : { importedRepos: [] })),
      fetch("/api/dsa/problems").then((r) => (r.ok ? r.json() : { problems: [] })),
      fetch("/api/interviews").then((r) => (r.ok ? r.json() : { sessions: [] })),
    ]).then(([rData, gData, pData, sData]) => {
      setResumes(rData.resumes ?? []);
      if (rData.resumes?.[0]) setResumeId(rData.resumes[0].id);
      setGithubRepos(gData.importedRepos ?? []);
      setProblems(pData.problems ?? []);
      if (pData.problems?.[0]) setCodingProblemId(pData.problems[0].id);
      setSessions((sData.sessions ?? []).filter((s: { status: string }) => s.status !== "COMPLETED").slice(0, 4));
    });
  }, []);

  async function handleStart(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          personality,
          difficulty,
          durationMinutes: Number(durationMinutes),
          targetRole: targetRole.trim() || null,
          targetCompany: targetCompany.trim() || null,
          jobDescription: jobDescription.trim() || null,
          customTopics: customTopics
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          resumeId: resumeId || null,
          githubRepoId: githubRepoId || null,
          codingProblemId: mode === "DSA" ? codingProblemId || null : null,
          learningMode,
          voiceEnabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create interview.");
        return;
      }
      router.push(`/interviews/${data.session.id}`);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
          <Mic className="h-7 w-7 text-indigo-400" /> AI Mock Interview Studio
        </h1>
        <p className="text-sm text-muted mt-1">
          Configure your realistic interview room. One question at a time, adaptive follow-ups, and real-time voice or text.
        </p>
      </div>

      {error && <AlertBanner tone="error" message={error} />}

      {sessions.length > 0 && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3 border-indigo-500/25">
          <div className="text-sm">
            <span className="font-semibold">Resume an unfinished session:</span>{" "}
            <span className="text-muted">{sessions[0].title}</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => router.push(`/interviews/${sessions[0].id}`)}>
            <Play className="h-3.5 w-3.5" /> Re-enter Room
          </Button>
        </Card>
      )}

      <form onSubmit={handleStart} className="grid lg:grid-cols-12 gap-6">
        {/* Mode Selector */}
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-semibold text-base">1. Select Interview Category</h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {MODES.map((m) => {
              const Icon = m.icon;
              const selected = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                    selected
                      ? "border-indigo-500 bg-indigo-500/10 shadow-sm shadow-indigo-500/15"
                      : "border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0c1222]/80 hover:border-slate-500"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-indigo-500/15 flex items-center justify-center text-indigo-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="font-semibold text-sm">{m.label}</span>
                  </div>
                  <p className="text-xs text-muted mt-2 leading-relaxed">{m.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Personality & Parameters */}
        <Card className="lg:col-span-5 p-5 sm:p-6 space-y-4 h-fit">
          <h2 className="font-semibold text-base">2. Interviewer Personality &amp; Context</h2>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted">Interviewer Personality</label>
            <div className="grid grid-cols-3 gap-2">
              {(["FRIENDLY", "PROFESSIONAL", "STRICT"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPersonality(p)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                    personality === p
                      ? "border-indigo-500 bg-indigo-500/15 text-indigo-300"
                      : "border-slate-300 dark:border-slate-800 text-muted"
                  }`}
                >
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2.5 text-sm"
              >
                <option value="ADAPTIVE">Adaptive (Dynamic)</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-muted">Duration</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2.5 text-sm"
              >
                <option value={15}>15 minutes (Sprint)</option>
                <option value={25}>25 minutes (Standard)</option>
                <option value={45}>45 minutes (Full Loop)</option>
                <option value={60}>60 minutes (Deep Loop)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted">Target Role</label>
              <Input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted">Target Company</label>
              <Input
                placeholder="Optional"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
              />
            </div>
          </div>

          {resumes.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted">Attach Resume Context</label>
              <select
                value={resumeId}
                onChange={(e) => setResumeId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2.5 text-sm"
              >
                <option value="">No resume attached</option>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.fileName} {r.targetCompany ? `(${r.targetCompany})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {githubRepos.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted">Attach GitHub Repository Context</label>
              <select
                value={githubRepoId}
                onChange={(e) => setGithubRepoId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2.5 text-sm"
              >
                <option value="">No repository attached</option>
                {githubRepos.map((repo) => (
                  <option key={repo.id} value={repo.id}>
                    {repo.fullName} {repo.primaryLanguage ? `(${repo.primaryLanguage})` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "DSA" && problems.length > 0 && (
            <div>
              <label className="text-xs font-medium text-muted">Select Coding Problem</label>
              <select
                value={codingProblemId}
                onChange={(e) => setCodingProblemId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2.5 text-sm"
              >
                {problems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.topic} • {p.difficulty})
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "CUSTOM" && (
            <div>
              <label className="text-xs font-medium text-muted">Custom Topics (comma-separated)</label>
              <Input
                placeholder="Java Concurrency, Indexing, REST APIs"
                value={customTopics}
                onChange={(e) => setCustomTopics(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-muted">Job Description (optional)</label>
            <Textarea
              rows={2}
              placeholder="Paste job requirements to focus questioning..."
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 cursor-pointer">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-cyan-400" />
              <div>
                <p className="text-xs font-semibold">Learning Mode</p>
                <p className="text-[11px] text-muted">Allow live hints &amp; post-turn coaching notes</p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={learningMode}
              onChange={(e) => setLearningMode(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
          </label>

          <Button type="submit" size="lg" className="w-full" disabled={creating}>
            <Play className="h-4 w-4" /> {creating ? "Preparing Room..." : "Enter Interview Room"}
          </Button>
          <div className="flex justify-center">
            <Badge>Voice, Camera &amp; Recording consent requested inside room</Badge>
          </div>
        </Card>
      </form>
    </div>
  );
}
