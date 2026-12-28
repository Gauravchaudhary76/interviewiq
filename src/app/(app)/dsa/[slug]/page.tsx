"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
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
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Hand,
  HelpCircle,
  PhoneOff,
  Radio,
} from "lucide-react";
import { AlertBanner, Badge, Button, Card, Skeleton, Textarea } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";
import { useTheme } from "@/components/theme-provider";
import { VoiceModelSelect } from "@/components/voice/voice-select";
import {
  INTERVIEWER_IDENTITIES,
  type InterviewPersonalityType,
  useVoiceInterview,
} from "@/lib/voice/use-voice-interview";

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

interface InterviewMessage {
  speaker: "AI" | "CANDIDATE" | "SYSTEM";
  content: string;
  timestampSec?: number;
}

export default function DsaWorkspacePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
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

  // Interactive AI Coding Interviewer state
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId);
  const [personality, setPersonality] = useState<InterviewPersonalityType>("PROFESSIONAL");
  const [messages, setMessages] = useState<InterviewMessage[]>([]);
  const [streamingQuestion, setStreamingQuestion] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [aiThinking, setAiThinking] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [autoFollowUpOnSubmit, setAutoFollowUpOnSubmit] = useState(true);

  // Voice & TTS state
  const [micEnabled, setMicEnabled] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState("auto");

  const elapsedRef = useRef(0);
  elapsedRef.current = elapsedSec;
  const answerStartRef = useRef(Date.now());
  const usedVoiceRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef(code);
  codeRef.current = code;
  const languageRef = useRef(language);
  languageRef.current = language;

  const handleFinalSpeech = useCallback((segment: string) => {
    usedVoiceRef.current = true;
    setChatInput((prev) => (prev ? `${prev.trim()} ${segment}` : segment));
  }, []);

  const {
    isAiSpeaking,
    isListening,
    interimText,
    voiceLevel,
    voiceDiag,
    speakAiText,
    interruptAiSpeech,
    beginStreamingSpeech,
    pushStreamingDelta,
    finishStreamingSpeech,
  } = useVoiceInterview({
    micEnabled,
    micMuted,
    isPaused: false,
    speakerMuted,
    speakerVolume: 0.92,
    selectedVoice,
    onFinalSpeech: handleFinalSpeech,
  });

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

  // Load saved user voice preference & default personality
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.preference?.preferredVoice) {
          setSelectedVoice(d.preference.preferredVoice);
        }
        if (d?.preference?.defaultPersonality && !initialSessionId) {
          setPersonality(d.preference.defaultPersonality);
        }
      })
      .catch(() => undefined);
  }, [initialSessionId]);

  // Hydrate existing interview session if launched via ?sessionId=...
  useEffect(() => {
    if (!initialSessionId) return;
    fetch(`/api/interviews/${initialSessionId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.session) return;
        const s = d.session;
        if (s.personality) setPersonality(s.personality);
        if (typeof s.durationSeconds === "number") setElapsedSec(s.durationSeconds);
        if (Array.isArray(s.transcript) && s.transcript.length > 0) {
          setMessages(
            s.transcript.map(
              (t: { speaker: "AI" | "CANDIDATE" | "SYSTEM"; content: string; timestampSec?: number }) => ({
                speaker: t.speaker,
                content: t.content,
                timestampSec: t.timestampSec,
              })
            )
          );
        }
      })
      .catch(() => undefined);
  }, [initialSessionId]);

  useEffect(() => {
    const t = setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingQuestion]);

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

  const ensureCodingSession = useCallback(async (): Promise<string | null> => {
    if (sessionId) return sessionId;
    if (!problem) return null;
    const res = await fetch("/api/interviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `DSA Interview — ${problem.title}`,
        mode: "DSA",
        personality,
        difficulty: problem.difficulty,
        durationMinutes: 35,
        codingProblemId: problem.id,
        voiceEnabled: true,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    setSessionId(data.session.id);
    return data.session.id;
  }, [sessionId, problem, personality]);

  const sendToCodingInterviewer = useCallback(
    async (
      action: "start" | "answer" | "clarify" | "hint" | "repeat" | "code_event",
      msg = "",
      sidOverride?: string
    ) => {
      if (aiThinking) return;
      interruptAiSpeech();
      setAiError(null);
      setAiThinking(true);
      setStreamingQuestion("");
      beginStreamingSpeech();

      const cleanMsg = msg.trim();
      const inputMode = usedVoiceRef.current || micEnabled ? "voice" : "text";
      const answerDur = Math.max(3, Math.round((Date.now() - answerStartRef.current) / 1000));

      try {
        const sid = sidOverride ?? (await ensureCodingSession());
        if (!sid) {
          setAiError("Could not initialize coding interview session.");
          return;
        }

        if ((action === "answer" || action === "clarify" || action === "hint") && cleanMsg) {
          setMessages((prev) => [
            ...prev,
            { speaker: "CANDIDATE", content: cleanMsg, timestampSec: elapsedRef.current },
          ]);
          setChatInput("");
          usedVoiceRef.current = false;
        } else if (action === "code_event" && cleanMsg) {
          setMessages((prev) => [
            ...prev,
            { speaker: "SYSTEM", content: cleanMsg, timestampSec: elapsedRef.current },
          ]);
        }

        const res = await fetch(`/api/interviews/${sid}/turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            message: cleanMsg,
            inputMode,
            elapsedSeconds: elapsedRef.current,
            answerDurationSeconds: answerDur,
            latestCode: codeRef.current,
            latestLanguage: languageRef.current,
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
              setStreamingQuestion(reply);
              pushStreamingDelta(payload.text, personality);
            } else if (payload.type === "speech_ready") {
              finishStreamingSpeech(payload.text || reply, personality);
            } else if (payload.type === "done") {
              const fullText = payload.fullText || reply;
              setStreamingQuestion("");
              setMessages((prev) => [
                ...prev,
                { speaker: "AI", content: fullText, timestampSec: elapsedRef.current },
              ]);
              answerStartRef.current = Date.now();
              finishStreamingSpeech(fullText, personality);
            } else if (payload.type === "error") {
              setAiError(payload.error || "Interviewer streaming failed.");
            }
          }
        }
      } finally {
        setAiThinking(false);
      }
    },
    [
      aiThinking,
      ensureCodingSession,
      interruptAiSpeech,
      micEnabled,
      personality,
      beginStreamingSpeech,
      pushStreamingDelta,
      finishStreamingSpeech,
    ]
  );

  async function handleStartLiveVoiceRound() {
    setMicMuted(false);
    setMicEnabled(true);
    const sid = await ensureCodingSession();
    if (sid) {
      await sendToCodingInterviewer("start", "", sid);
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

        // Trigger a live spoken interviewer follow-up when a DSA round is active
        if (isSubmit && autoFollowUpOnSubmit && sessionId && messages.length > 0 && !aiThinking) {
          const ex: ExecResult = data.execution;
          const summary = `Submitted ${language} solution: ${ex.status} (${ex.passedCount}/${ex.totalCount} test cases passed in ${ex.executionTimeMs}ms).${
            ex.stderr ? ` Error: ${ex.stderr.slice(0, 180)}` : ""
          }`;
          void sendToCodingInterviewer("code_event", summary, sessionId);
        }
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

  async function handleEndRound() {
    if (!sessionId || completing) return;
    interruptAiSpeech();
    setMicEnabled(false);
    setCompleting(true);
    try {
      const res = await fetch(`/api/interviews/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationSeconds: elapsedSec }),
      });
      const data = await res.json();
      if (res.ok && data.report?.id) {
        router.push(`/reports/${data.report.id}`);
      } else {
        setAiError(data.error || "Failed to generate DSA interview report.");
      }
    } finally {
      setCompleting(false);
    }
  }

  if (loading || !problem) {
    return <Skeleton className="h-[80vh] w-full" />;
  }

  const monacoLang = language === "cpp" ? "cpp" : language;
  const persona = INTERVIEWER_IDENTITIES[personality];
  const latestAiMessage = [...messages].reverse().find((m) => m.speaker === "AI")?.content ?? null;
  const liveQuestionText =
    streamingQuestion ||
    latestAiMessage ||
    `Click "Start Live Voice Round" to have ${persona.name} ask you live questions aloud while you speak your reasoning and code.`;

  return (
    <div className="space-y-3">
      {/* Top IDE Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-mono text-muted px-2">
            <Clock className="h-3.5 w-3.5" /> {formatDuration(elapsedSec)}
          </div>
          {sessionId && messages.length > 0 && (
            <Button
              size="sm"
              variant="danger"
              disabled={completing}
              onClick={handleEndRound}
            >
              <PhoneOff className="h-3.5 w-3.5" />{" "}
              {completing ? "Grading Round..." : "End Round & Report"}
            </Button>
          )}
        </div>
      </div>

      {/* Multi-Panel IDE Grid */}
      <div className="grid lg:grid-cols-12 gap-3 items-stretch">
        {/* LEFT PANEL: Problem Statement, Constraints, Examples, Hints */}
        <Card className="lg:col-span-3 p-4 space-y-4 max-h-[84vh] overflow-y-auto">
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
        <div className="lg:col-span-5 flex flex-col gap-3">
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

            {sessionId && messages.length > 0 && (
              <label className="flex items-center gap-2 text-[11px] text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoFollowUpOnSubmit}
                  onChange={(e) => setAutoFollowUpOnSubmit(e.target.checked)}
                  className="h-3.5 w-3.5 accent-indigo-600"
                />
                Interviewer automatically asks a live follow-up question when I click Submit
              </label>
            )}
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

        {/* RIGHT PANEL: Live Voice AI Coding Interviewer */}
        <Card className="lg:col-span-4 p-4 flex flex-col justify-between gap-3 max-h-[84vh]">
          {/* Interviewer Profile + Voice Bar */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white font-bold text-xs shrink-0 ${
                    isAiSpeaking ? "ring-4 ring-indigo-500/40 animate-pulse" : ""
                  }`}
                >
                  {persona.initials}
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-xs truncate">{persona.name}</p>
                  <p className="text-[11px] text-muted truncate">
                    {isAiSpeaking
                      ? "Speaking live..."
                      : aiThinking
                        ? "Thinking..."
                        : isListening
                          ? "Listening to you..."
                          : persona.role}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  title={speakerMuted ? "Unmute Interviewer" : "Mute Interviewer"}
                  onClick={() => {
                    if (!speakerMuted) interruptAiSpeech();
                    setSpeakerMuted((m) => !m);
                  }}
                >
                  {speakerMuted ? (
                    <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-indigo-400" />
                  )}
                </Button>
                {messages.length === 0 ? (
                  <Button
                    size="sm"
                    onClick={handleStartLiveVoiceRound}
                    disabled={aiThinking}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Start Live Round
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={aiThinking}
                    onClick={() => sendToCodingInterviewer("repeat")}
                    title="Repeat last live question aloud"
                  >
                    <RotateCcw className="h-3 w-3" /> Repeat
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {!sessionId && (
                <select
                  value={personality}
                  onChange={(e) => setPersonality(e.target.value as InterviewPersonalityType)}
                  aria-label="Interviewer Personality"
                  className="rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-2.5 py-1.5 text-[11px]"
                >
                  <option value="FRIENDLY">Friendly Mentor</option>
                  <option value="PROFESSIONAL">Professional</option>
                  <option value="STRICT">Strict Staff Eng</option>
                </select>
              )}
              <div className={sessionId ? "col-span-2" : ""}>
                <VoiceModelSelect
                  value={selectedVoice}
                  onChange={(v) => {
                    setSelectedVoice(v);
                    fetch("/api/settings", {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ preferredVoice: v }),
                    }).catch(() => undefined);
                  }}
                  ariaLabel="DSA Interviewer Voice Model"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-2.5 py-1.5 text-[11px]"
                />
              </div>
            </div>

            {aiError && <AlertBanner tone="warning" message={aiError} />}
          </div>

          {/* Pinned LIVE QUESTION Spotlight */}
          <div className="rounded-xl border border-indigo-500/35 bg-gradient-to-br from-indigo-500/10 to-cyan-500/5 p-3 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-400 flex items-center gap-1.5">
                <Radio className={`h-3 w-3 ${isAiSpeaking || messages.length > 0 ? "text-emerald-400 animate-pulse" : ""}`} />
                Live Interview Question
              </span>
              {isAiSpeaking && (
                <Button size="sm" variant="danger" onClick={interruptAiSpeech}>
                  <Hand className="h-3 w-3" /> Interrupt
                </Button>
              )}
            </div>
            <p className="text-xs sm:text-sm font-medium leading-relaxed">
              {liveQuestionText}
            </p>
          </div>

          {/* Conversation History */}
          <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[160px]">
            {messages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 p-4 text-xs text-muted text-center">
                Enable your microphone and click &ldquo;Start Live Round&rdquo;. Your AI interviewer will speak live questions while you explain your approach and write code.
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl p-2.5 text-xs leading-relaxed ${
                    m.speaker === "AI"
                      ? "bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      : m.speaker === "SYSTEM"
                        ? "bg-cyan-500/10 border border-cyan-500/20 text-[11px] font-mono"
                        : "bg-indigo-500/15 border border-indigo-500/25 ml-4"
                  }`}
                >
                  <p className="font-semibold text-[10px] text-muted mb-0.5 flex justify-between">
                    <span>
                      {m.speaker === "AI"
                        ? persona.name
                        : m.speaker === "SYSTEM"
                          ? "IDE Execution"
                          : "You (Spoken/Typed)"}
                    </span>
                    {typeof m.timestampSec === "number" && (
                      <span className="font-mono">{formatDuration(m.timestampSec)}</span>
                    )}
                  </p>
                  {m.content || "..."}
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Candidate Live Speech + Text Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (chatInput.trim()) sendToCodingInterviewer("answer", chatInput);
            }}
            className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 shrink-0"
          >
            {/* Mic Bar + VAD Level */}
            <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
              <div className="flex items-center gap-2 min-w-0">
                <Button
                  type="button"
                  size="sm"
                  variant={micEnabled && !micMuted ? "secondary" : "outline"}
                  onClick={() => {
                    if (!micEnabled) {
                      setMicEnabled(true);
                      setMicMuted(false);
                    } else {
                      setMicMuted((m) => !m);
                    }
                  }}
                >
                  {micEnabled && !micMuted ? (
                    <>
                      <Mic className="h-3.5 w-3.5 text-emerald-400" /> Mic Live
                    </>
                  ) : (
                    <>
                      <MicOff className="h-3.5 w-3.5 text-rose-400" /> Enable Mic
                    </>
                  )}
                </Button>
                <span className="truncate">{voiceDiag}</span>
              </div>
              {micEnabled && !micMuted && (
                <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden shrink-0">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${voiceLevel}%` }}
                  />
                </div>
              )}
            </div>

            {interimText && (
              <p className="text-[11px] italic text-indigo-400">
                Hearing live: &ldquo;{interimText}&rdquo;
              </p>
            )}

            <Textarea
              rows={2}
              placeholder={
                micEnabled && !micMuted
                  ? "Speak your approach, complexity, or answer — appears live here..."
                  : "Enable mic to speak, or type your explanation / complexity..."
              }
              value={chatInput}
              onChange={(e) => {
                usedVoiceRef.current = false;
                setChatInput(e.target.value);
              }}
              disabled={aiThinking}
            />

            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={aiThinking}
                onClick={() =>
                  sendToCodingInterviewer(
                    "clarify",
                    chatInput || "Could you clarify the constraints or edge case expectations?"
                  )
                }
              >
                <HelpCircle className="h-3.5 w-3.5" /> Clarify
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={aiThinking}
                onClick={() => sendToCodingInterviewer("hint", chatInput)}
              >
                <Lightbulb className="h-3.5 w-3.5" /> Nudge
              </Button>
              <Button
                type="submit"
                size="sm"
                className="flex-1"
                disabled={!chatInput.trim() || aiThinking}
              >
                <Send className="h-3.5 w-3.5" />{" "}
                {aiThinking ? "Thinking..." : "Send Spoken Answer"}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
