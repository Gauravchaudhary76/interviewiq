"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import Editor from "@monaco-editor/react";
import {
  Play,
  Send,
  RotateCcw,
  Lightbulb,
  CheckCircle2,
  XCircle,
  Clock,
  Sparkles,
  ArrowLeft,
  Terminal,
} from "lucide-react";
import { AlertBanner, Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";

type Lang = "python" | "javascript" | "java" | "cpp";

interface ProblemDetail {
  id: string;
  slug: string;
  title: string;
  topic: string;
  difficulty: string;
  description: string;
  constraints: string[];
  examples: Array<{ input: string; output: string; explanation?: string }>;
  hints: string[];
  starterCode: Record<Lang, string>;
  expectedTime: string;
  expectedSpace: string;
  totalTestCount: number;
}

interface ExecResult {
  status: string;
  passedCount: number;
  totalCount: number;
  executionTimeMs: number;
  stdout: string;
  stderr: string;
  providerUsed: string;
  results: Array<{
    testCaseIndex: number;
    isHidden: boolean;
    passed: boolean;
    input: string;
    expectedOutput: string;
    actualOutput: string;
  }>;
}

interface AiCodeReview {
  timeComplexity: string;
  spaceComplexity: string;
  readabilityScore: number;
  edgeCasesCovered: string[];
  edgeCasesMissed: string[];
  feedback: string;
}

export default function DsaWorkspacePage() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const { theme } = useTheme();
  const slug = params.slug;
  const initialSessionId = searchParams.get("sessionId");

  const [problem, setProblem] = useState<ProblemDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [language, setLanguage] = useState<Lang>("python");
  const [code, setCode] = useState("");
  const [revealedHints, setRevealedHints] = useState(0);

  const [running, setRunning] = useState(false);
  const [execution, setExecution] = useState<ExecResult | null>(null);
  const [aiReview, setAiReview] = useState<AiCodeReview | null>(null);

  // Right-panel AI Coding Interviewer
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const [messages, setMessages] = useState<Array<{ speaker: string; content: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/dsa/problems/${slug}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.problem) {
          setProblem(d.problem);
          setCode(d.problem.starterCode.python ?? "");
        }
      })
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    const t = setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, []);

  function handleLanguageChange(next: Lang) {
    setLanguage(next);
    if (problem) {
      setCode(problem.starterCode[next] ?? "");
    }
  }

  function handleReset() {
    if (problem) {
      setCode(problem.starterCode[language] ?? "");
      setExecution(null);
      setAiReview(null);
    }
  }

  async function runOrSubmit(isSubmit: boolean) {
    if (!problem || running) return;
    setRunning(true);
    try {
      const res = await fetch("/api/dsa/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemSlug: problem.slug,
          language,
          sourceCode: code,
          isSubmit,
          sessionId,
          hintsUsedCount: revealedHints,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setExecution(data.execution);
        if (data.aiReview) setAiReview(data.aiReview);
      } else {
        setExecution({
          status: "ERROR",
          passedCount: 0,
          totalCount: 0,
          executionTimeMs: 0,
          stdout: "",
          stderr: data.error || "Execution failed.",
          providerUsed: "client",
          results: [],
        });
      }
    } finally {
      setRunning(false);
    }
  }

  async function ensureCodingSession(): Promise<string | null> {
    if (sessionId) return sessionId;
    if (!problem) return null;
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `DSA Interview — ${problem.title}`,
        mode: "DSA",
        personality: "PROFESSIONAL",
        difficulty: problem.difficulty,
        durationMinutes: 35,
        codingProblemId: problem.id,
        voiceEnabled: false,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setSessionId(data.session.id);
    return data.session.id;
  }

  async function sendToCodingInterviewer(action: "start" | "answer" | "hint", msg = "") {
    if (aiThinking) return;
    setAiError(null);
    setAiThinking(true);

    try {
      const sid = await ensureCodingSession();
      if (!sid) {
        setAiError("Could not initialize coding interview session.");
        return;
      }

      if (msg.trim()) {
        setMessages((prev) => [...prev, { speaker: "CANDIDATE", content: msg.trim() }]);
        setChatInput("");
      }

      const res = await fetch(`/api/interviews/${sid}/turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          message: msg.trim(),
          inputMode: "text",
          elapsedSeconds: elapsedSec,
          latestCode: code,
          latestLanguage: language,
        }),
      });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setAiError(d.message || d.error || "AI interviewer unavailable.");
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let buffer = "";
      let reply = "";
      setMessages((prev) => [...prev, { speaker: "AI", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const p of parts) {
          const line = p.trim();
          if (!line.startsWith("data:")) continue;
          const payload = JSON.parse(line.replace(/^data:\s*/, ""));
          if (payload.type === "delta") {
            reply += payload.text;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { speaker: "AI", content: reply };
              return next;
            });
          } else if (payload.type === "done" && payload.fullText) {
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { speaker: "AI", content: payload.fullText };
              return next;
            });
          }
        }
      }
    } finally {
      setAiThinking(false);
    }
  }

  if (loading || !problem) {
    return <Skeleton className="h-[80vh] w-full" />;
  }

  const monacoLang = language === "cpp" ? "cpp" : language;

  return (
    <div className="space-y-3">
      {/* Top IDE Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/dsa">
            <Button size="sm" variant="ghost">
              <ArrowLeft className="h-4 w-4" /> Problems
            </Button>
          </Link>
          <h1 className="font-bold text-lg">{problem.title}</h1>
          <Badge tone="indigo">{problem.topic}</Badge>
          <Badge tone={problem.difficulty === "HARD" ? "rose" : problem.difficulty === "EASY" ? "emerald" : "amber"}>
            {problem.difficulty}
          </Badge>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono text-muted">
          <Clock className="h-3.5 w-3.5" /> {formatDuration(elapsedSec)}
        </div>
      </div>

      {/* Multi-Panel IDE Grid */}
      <div className="grid lg:grid-cols-12 gap-3 items-stretch">
        {/* LEFT PANEL: Problem Statement, Constraints, Examples, Hints */}
        <Card className="lg:col-span-3 p-4 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="space-y-2">
            <h2 className="font-semibold text-sm">Problem Statement</h2>
            <p className="text-xs sm:text-sm text-muted whitespace-pre-line leading-relaxed">
              {problem.description}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-muted">Examples</h3>
            {problem.examples.map((ex, i) => (
              <div key={i} className="rounded-xl bg-slate-100 dark:bg-slate-900 p-3 text-xs font-mono space-y-1">
                <p><span className="text-muted">In:</span> {ex.input}</p>
                <p><span className="text-muted">Out:</span> {ex.output}</p>
                {ex.explanation && <p className="font-sans text-muted">{ex.explanation}</p>}
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold text-xs uppercase tracking-wider text-muted">Constraints</h3>
            <ul className="space-y-1 text-xs font-mono text-muted">
              {problem.constraints.map((c, i) => (
                <li key={i}>• {c}</li>
              ))}
            </ul>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5 text-amber-400" /> Hints ({revealedHints}/{problem.hints.length})
              </span>
              {revealedHints < problem.hints.length && (
                <Button size="sm" variant="ghost" onClick={() => setRevealedHints((h) => h + 1)}>
                  Reveal Hint
                </Button>
              )}
            </div>
            {problem.hints.slice(0, revealedHints).map((h, idx) => (
              <div key={idx} className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-2.5 text-xs">
                {h}
              </div>
            ))}
          </div>
        </Card>

        {/* CENTRE + BOTTOM PANEL: Monaco Editor + Test Execution */}
        <div className="lg:col-span-6 flex flex-col gap-3">
          <Card className="p-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value as Lang)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#090e1a] px-3 py-1.5 text-xs font-semibold"
              >
                <option value="python">Python 3</option>
                <option value="javascript">JavaScript (Node.js)</option>
                <option value="java">Java</option>
                <option value="cpp">C++ 17</option>
              </select>

              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" onClick={handleReset}>
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </Button>
                <Button size="sm" variant="secondary" disabled={running} onClick={() => runOrSubmit(false)}>
                  <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Run Code"}
                </Button>
                <Button size="sm" disabled={running} onClick={() => runOrSubmit(true)}>
                  <Send className="h-3.5 w-3.5" /> Submit
                </Button>
              </div>
            </div>

            <div className="h-[360px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <Editor
                height="100%"
                language={monacoLang}
                theme={theme === "dark" ? "vs-dark" : "light"}
                value={code}
                onChange={(v) => setCode(v ?? "")}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  tabSize: 4,
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                }}
              />
            </div>
          </Card>

          {/* BOTTOM PANEL: Execution Results & Complexity */}
          <Card className="p-4 space-y-3 max-h-64 overflow-y-auto">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Terminal className="h-4 w-4 text-cyan-400" /> Sandbox Execution Console
              </span>
              {execution && (
                <div className="flex items-center gap-2">
                  <Badge tone={execution.status === "PASSED" ? "emerald" : "rose"}>
                    {execution.status} ({execution.passedCount}/{execution.totalCount})
                  </Badge>
                  <span className="text-[11px] font-mono text-muted">
                    {execution.executionTimeMs} ms • {execution.providerUsed}
                  </span>
                </div>
              )}
            </div>

            {!execution ? (
              <p className="text-xs text-muted">
                Click &ldquo;Run Code&rdquo; to execute visible test cases in the isolated sandbox, or &ldquo;Submit&rdquo; to evaluate all {problem.totalTestCount} test cases.
              </p>
            ) : (
              <div className="space-y-2">
                {execution.stderr && (
                  <pre className="rounded-xl bg-rose-950/50 border border-rose-500/30 p-3 text-xs font-mono text-rose-200 whitespace-pre-wrap">
                    {execution.stderr}
                  </pre>
                )}
                <div className="grid sm:grid-cols-2 gap-2">
                  {execution.results.map((r) => (
                    <div
                      key={r.testCaseIndex}
                      className={`rounded-xl border p-2.5 text-xs font-mono space-y-1 ${
                        r.passed
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : "border-rose-500/30 bg-rose-500/5"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span>
                          Case #{r.testCaseIndex + 1} {r.isHidden ? "(Hidden)" : ""}
                        </span>
                        {r.passed ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-rose-400" />
                        )}
                      </div>
                      {!r.isHidden && (
                        <>
                          <p className="text-[11px] text-muted truncate">In: {r.input}</p>
                          <p className="text-[11px]">Expected: {r.expectedOutput} | Got: {r.actualOutput}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                {aiReview && (
                  <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs space-y-1">
                    <div className="flex flex-wrap gap-2 font-mono">
                      <Badge tone="indigo">Time: {aiReview.timeComplexity}</Badge>
                      <Badge tone="cyan">Space: {aiReview.spaceComplexity}</Badge>
                      <Badge tone="emerald">Readability: {aiReview.readabilityScore}/100</Badge>
                    </div>
                    <p className="pt-1 text-slate-200">{aiReview.feedback}</p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT PANEL: AI Coding Interviewer */}
        <Card className="lg:col-span-3 p-4 flex flex-col justify-between gap-3 max-h-[82vh]">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-sm flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-400" /> AI Coding Interviewer
              </span>
              {messages.length === 0 && (
                <Button size="sm" onClick={() => sendToCodingInterviewer("start")} disabled={aiThinking}>
                  Start
                </Button>
              )}
            </div>
            <p className="text-[11px] text-muted">
              Explains zero spoilers. Probes your approach, complexity, and edge cases based on your live code.
            </p>
            {aiError && <AlertBanner tone="warning" message={aiError} />}
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 min-h-[260px]">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-4 text-xs text-muted text-center">
                Click &ldquo;Start&rdquo; to walk through your intuition and approach with the AI coding interviewer.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                    m.speaker === "AI"
                      ? "bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      : "bg-indigo-500/15 border border-indigo-500/25 ml-4"
                  }`}
                >
                  <p className="font-semibold text-[10px] text-muted mb-0.5">
                    {m.speaker === "AI" ? "Interviewer" : "You"}
                  </p>
                  {m.content || "..."}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (chatInput.trim()) sendToCodingInterviewer("answer", chatInput);
            }}
            className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800"
          >
            <Input
              placeholder="Explain your approach or complexity..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={aiThinking}
            />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={aiThinking}
                onClick={() => sendToCodingInterviewer("hint")}
              >
                <Lightbulb className="h-3.5 w-3.5" /> Nudge
              </Button>
              <Button type="submit" size="sm" className="flex-1" disabled={!chatInput.trim() || aiThinking}>
                {aiThinking ? "Thinking..." : "Send"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
