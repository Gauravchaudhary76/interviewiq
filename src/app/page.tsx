"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  ArrowRight,
  Mic,
  FileText,
  Code2,
  BarChart3,
  ShieldCheck,
  Brain,
  Video,
  CheckCircle2,
  ChevronDown,
  Terminal,
  Cpu,
  Layers,
  Sun,
  Moon,
} from "lucide-react";
import { Button, Card, Badge } from "@/components/ui/primitives";
import { useTheme } from "@/components/theme-provider";

const FAQS = [
  {
    q: "How is INTERVIEWIQ different from a standard AI chatbot?",
    a: "Standard chatbots answer whatever you prompt them. INTERVIEWIQ runs a stateful 9-stage interview state machine that asks one primary question at a time, remembers every earlier response, challenges vague claims, probes for justification, adapts difficulty, and separates the live interviewer from the post-interview evidence evaluator.",
  },
  {
    q: "Which AI and voice providers are supported?",
    a: "You can connect Google Gemini, OpenAI, Anthropic Claude, or any OpenAI-compatible endpoint (Groq, OpenRouter, Ollama) securely on the server. Voice works out of the box via browser Web Speech APIs with optional OpenAI Whisper/TTS and ElevenLabs upgrades.",
  },
  {
    q: "Is candidate code executed safely in DSA Arena?",
    a: "Yes. Candidate code is never evaluated inside the Next.js server process. It runs inside an isolated execution service (containerized Piston/Judge0 or an isolated subprocess worker with stripped environment variables, memory limits, and hard timeouts).",
  },
  {
    q: "What does the camera analysis actually measure?",
    a: "With explicit opt-in consent, MediaPipe measures strictly observable presentation signals: frame presence, head orientation toward the camera, posture alignment, and movement stability. INTERVIEWIQ never claims to detect emotions, nervousness, or dishonesty from facial expressions.",
  },
  {
    q: "Can I delete my uploaded resumes and interview recordings?",
    a: "Yes. You have full deletion controls for every resume, interview session, and saved WebM recording in your workspace and Settings.",
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [activePersona, setActivePersona] = useState<"FRIENDLY" | "PROFESSIONAL" | "STRICT">("PROFESSIONAL");

  const personaPreview = {
    FRIENDLY: {
      name: "Aarav Mehta — Friendly Mentor",
      line: "Good start on encapsulation! Can you walk me through a concrete Java class from your Expense Tracker where keeping fields private prevented invalid state?",
    },
    PROFESSIONAL: {
      name: "Elena Vance — Engineering Hiring Manager",
      line: "You mentioned Java Collections and File Handling in your Expense Tracker. Why did you choose flat-file serialization over an embedded database, and how does it behave under concurrent writes?",
    },
    STRICT: {
      name: "Vikram Khanna — Principal Staff Engineer",
      line: "Saying you 'optimized performance' isn't enough. What exact metric improved, what was your Big-O bottleneck before the change, and how did you benchmark it?",
    },
  }[activePersona];

  return (
    <div className="min-h-screen flex flex-col bg-grid-pattern">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/80 dark:bg-[#060913]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white shadow-md shadow-indigo-500/25">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="font-bold tracking-tight text-base">INTERVIEWIQ</span>
              <span className="hidden sm:inline-block ml-2 text-[11px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-500 dark:text-indigo-300 font-medium">
                AI Simulation Platform
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted">
            <a href="#how-it-works" className="hover:text-slate-900 dark:hover:text-white transition">How It Works</a>
            <a href="#resume-intel" className="hover:text-slate-900 dark:hover:text-white transition">Resume AI</a>
            <a href="#dsa-arena" className="hover:text-slate-900 dark:hover:text-white transition">DSA Arena</a>
            <a href="#reports" className="hover:text-slate-900 dark:hover:text-white transition">Reports</a>
            <a href="#faq" className="hover:text-slate-900 dark:hover:text-white transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button size="sm">
                Start Practising <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* 1 & 2. Hero + Start Practising CTA */}
      <section className="pt-16 pb-20 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <Badge tone="indigo">
              <Sparkles className="h-3.5 w-3.5" /> Practise Like It&apos;s Real. Perform With Confidence.
            </Badge>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.08]">
              An AI Interviewer That{" "}
              <span className="bg-gradient-to-r from-indigo-400 via-cyan-400 to-emerald-400 bg-clip-text text-transparent">
                Listens, Challenges &amp; Evaluates
              </span>{" "}
              Like a Principal Engineer.
            </h1>
            <p className="text-base sm:text-lg text-muted max-w-2xl leading-relaxed">
              Simulate campus placements, software engineering, HR, project deep-dive, system design,
              and live DSA coding interviews with real-time voice, barge-in turn management, resume
              intelligence, and evidence-backed performance reports.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/register">
                <Button size="lg">
                  Start Practising Free <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  Open Candidate Workspace
                </Button>
              </Link>
            </div>
            <div className="flex flex-wrap gap-6 pt-3 text-xs text-muted">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Stateful 9-Stage Interview Engine
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Isolated 4-Language DSA Sandbox
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Consent-First Camera &amp; Replay
              </span>
            </div>
          </div>

          {/* Live Interview Room Preview Card */}
          <div className="lg:col-span-5">
            <Card className="p-5 sm:p-6 border-indigo-500/30 shadow-2xl shadow-indigo-500/10 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white font-semibold">
                    EV
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Live Technical Interview</p>
                    <p className="text-xs text-muted">Stage 4/9 • Technical Assessment</p>
                  </div>
                </div>
                <Badge tone="emerald">Listening</Badge>
              </div>
              <div className="space-y-3 text-sm">
                <div className="rounded-xl bg-slate-100 dark:bg-slate-900/90 p-3.5 border border-slate-200 dark:border-slate-800">
                  <p className="text-[11px] uppercase tracking-wider text-indigo-500 font-semibold mb-1">
                    AI Interviewer
                  </p>
                  <p className="leading-relaxed">
                    &ldquo;You mentioned using encapsulation in your Java Expense Tracker. What breaks if those fields are exposed as public instead of private?&rdquo;
                  </p>
                </div>
                <div className="rounded-xl bg-indigo-500/10 p-3.5 border border-indigo-500/20">
                  <p className="text-[11px] uppercase tracking-wider text-cyan-500 font-semibold mb-1">
                    Candidate Transcript • 138 WPM
                  </p>
                  <p className="leading-relaxed text-muted">
                    &ldquo;External classes could mutate the transaction balance directly without running validation, breaking invariants during file persistence...&rdquo;
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 text-xs text-muted">
                <span>Barge-in enabled • Subtitles live</span>
                <span className="font-mono text-indigo-400">08:42 / 25:00</span>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* 3. How It Works */}
      <section id="how-it-works" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="max-w-2xl space-y-2">
            <Badge tone="cyan">Workflow</Badge>
            <h2 className="text-3xl font-bold tracking-tight">How INTERVIEWIQ Works</h2>
            <p className="text-muted">End-to-end simulation engineered around real technical hiring loops.</p>
          </div>
          <div className="grid md:grid-cols-4 gap-5">
            {[
              {
                step: "01",
                icon: FileText,
                title: "Upload Resume & JD",
                desc: "PDF/DOCX parsing extracts projects, skills, and weak claims, generating company-tailored questions.",
              },
              {
                step: "02",
                icon: Mic,
                title: "Enter Realistic Room",
                desc: "Choose HR, Technical, Project Deep Dive, DSA, or System Design with Friendly, Professional, or Strict style.",
              },
              {
                step: "03",
                icon: Code2,
                title: "Speak & Code Live",
                desc: "Answer verbally with VAD turn detection or solve DSA problems in an isolated 4-language IDE.",
              },
              {
                step: "04",
                icon: BarChart3,
                title: "Evidence-Based Report",
                desc: "Review transcript citations, replay timestamps, observable speech/camera telemetry, and a 6-day study plan.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.step} className="p-5 space-y-3 hover:border-indigo-500/40 transition">
                  <div className="flex items-center justify-between">
                    <div className="h-10 w-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs text-muted">{item.step}</span>
                  </div>
                  <h3 className="font-semibold text-base">{item.title}</h3>
                  <p className="text-sm text-muted leading-relaxed">{item.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. AI Interviewer Introduction */}
      <section className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70 bg-slate-100/40 dark:bg-slate-900/25">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <Badge tone="indigo">AI Interviewer Engine</Badge>
            <h2 className="text-3xl font-bold tracking-tight">
              Three Realistic Interviewer Personalities
            </h2>
            <p className="text-muted leading-relaxed">
              Every candidate prepares differently. Switch between supportive mentoring, balanced corporate
              hiring managers, or high-bar staff engineers who challenge every unverified assumption.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              {(["FRIENDLY", "PROFESSIONAL", "STRICT"] as const).map((p) => (
                <Button
                  key={p}
                  variant={activePersona === p ? "primary" : "outline"}
                  size="sm"
                  onClick={() => setActivePersona(p)}
                >
                  {p.charAt(0) + p.slice(1).toLowerCase()}
                </Button>
              ))}
            </div>
          </div>
          <Card className="p-6 space-y-4 border-indigo-500/25">
            <div className="flex items-center justify-between">
              <p className="font-semibold">{personaPreview.name}</p>
              <Badge tone={activePersona === "STRICT" ? "rose" : activePersona === "FRIENDLY" ? "emerald" : "indigo"}>
                {activePersona}
              </Badge>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              &ldquo;{personaPreview.line}&rdquo;
            </p>
            <p className="text-xs text-muted">
              Rule enforced: one primary question per turn, zero leaked future question lists, full memory across stages.
            </p>
          </Card>
        </div>
      </section>

      {/* 5. Resume-Based Interview Demonstration */}
      <section id="resume-intel" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <Card className="p-6 space-y-4 order-2 lg:order-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-indigo-400">EXTRACTED PROJECT • JAVA</span>
              <Badge tone="amber">1 Vague Claim Flagged</Badge>
            </div>
            <div>
              <h4 className="font-semibold">Expense Tracker (Java • OOP • Collections • File Handling)</h4>
              <p className="text-xs text-muted mt-1">
                Generated Targeted Interview Questions:
              </p>
            </div>
            <ul className="space-y-2 text-sm">
              {[
                "1. Explain your project architecture and package boundaries.",
                "2. Where did you implement encapsulation and why?",
                "3. How does your application serialize and query stored records?",
                "4. What happens if two updates write to your file concurrently?",
              ].map((q) => (
                <li key={q} className="rounded-lg bg-slate-100 dark:bg-slate-900 px-3 py-2 text-xs sm:text-sm">
                  {q}
                </li>
              ))}
            </ul>
          </Card>
          <div className="space-y-4 order-1 lg:order-2">
            <Badge tone="cyan">Resume Intelligence</Badge>
            <h2 className="text-3xl font-bold tracking-tight">
              Questions Built From Your Actual Projects — Never Generic Filler
            </h2>
            <p className="text-muted leading-relaxed">
              Upload your PDF or DOCX resume. INTERVIEWIQ extracts education, skills, internships,
              and projects, spots weak or unquantified claims, lets you edit any misparsed field,
              and feeds your exact context into the live interviewer.
            </p>
          </div>
        </div>
      </section>

      {/* 6. DSA Arena Demonstration */}
      <section id="dsa-arena" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70 bg-slate-100/40 dark:bg-slate-900/25">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <Badge tone="emerald">DSA Arena</Badge>
            <h2 className="text-3xl font-bold tracking-tight">
              Multi-Panel Coding IDE + Socratic AI Interviewer
            </h2>
            <p className="text-muted leading-relaxed">
              Practise across 18 core DSA topics in Python, JavaScript, Java, and C++. Code runs
              in an isolated sandbox with memory caps and timeouts while the AI interviewer guides
              brute-force intuition, optimization, and edge cases without spoiling the answer.
            </p>
          </div>
          <Card className="p-5 font-mono text-xs space-y-3 bg-[#090e1a] text-slate-200 border-slate-800">
            <div className="flex items-center justify-between text-slate-400 border-b border-slate-800 pb-2">
              <span className="flex items-center gap-1.5">
                <Terminal className="h-3.5 w-3.5 text-emerald-400" /> Two Sum • Python / Java / C++ / JS
              </span>
              <span className="text-emerald-400">4/4 Tests Passed • 38ms</span>
            </div>
            <pre className="overflow-x-auto leading-relaxed text-indigo-200">
{`def twoSum(nums: list[int], target: int) -> list[int]:
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i`}
            </pre>
            <div className="rounded-lg bg-indigo-500/10 border border-indigo-500/25 p-3 font-sans text-slate-200">
              <span className="text-indigo-400 font-semibold">AI Interviewer:</span>{" "}
              &ldquo;Nice O(n) HashMap pass. What is your space complexity, and how would this change if the input array were already sorted?&rdquo;
            </div>
          </Card>
        </div>
      </section>

      {/* 7. Performance Report Preview */}
      <section id="reports" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-7xl mx-auto space-y-8">
          <div className="max-w-2xl space-y-2">
            <Badge tone="indigo">Evidence-Based Evaluation</Badge>
            <h2 className="text-3xl font-bold tracking-tight">
              Every Score Backed by Verbatim Evidence
            </h2>
            <p className="text-muted">
              No arbitrary numbers. Technical accuracy, problem-solving, code quality, speech clarity,
              and observable presentation telemetry are scored separately with clickable replay timestamps.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              {
                title: "Technical & Code Rubric",
                detail: "Correct vs partial vs missed concepts, complexity analysis, and test coverage.",
                score: "Evidence Citations",
              },
              {
                title: "Speech & Structure Telemetry",
                detail: "Words per minute, filler word frequency ('actually', 'basically'), pauses, and answer focus.",
                score: "Transcript Timestamps",
              },
              {
                title: "6-Day Improvement Roadmap",
                detail: "Personalized daily study blocks and saved mistake bank routed directly to Learning Centre.",
                score: "Actionable Plan",
              },
            ].map((card) => (
              <Card key={card.title} className="p-6 space-y-2">
                <Badge tone="cyan">{card.score}</Badge>
                <h3 className="font-semibold text-lg pt-1">{card.title}</h3>
                <p className="text-sm text-muted leading-relaxed">{card.detail}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Platform Features */}
      <section className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70 bg-slate-100/40 dark:bg-slate-900/25">
        <div className="max-w-7xl mx-auto space-y-8">
          <h2 className="text-3xl font-bold tracking-tight">Built Like a Production SaaS Platform</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { icon: Brain, title: "Multi-Provider AI", desc: "Gemini, OpenAI, Anthropic & custom endpoints with AES-256 encrypted server keys." },
              { icon: Video, title: "Consent-First Vision", desc: "MediaPipe head/posture signals & optional WebM replay with instant deletion." },
              { icon: Layers, title: "System Design Canvas", desc: "Interactive architecture whiteboard shared live with the AI interviewer." },
              { icon: ShieldCheck, title: "Security & Privacy", desc: "Isolated code runner, HTTP-only JWT sessions, rate limiting & strict validation." },
            ].map((f) => {
              const Icon = f.icon;
              return (
                <Card key={f.title} className="p-5 space-y-2.5">
                  <Icon className="h-5 w-5 text-indigo-400" />
                  <h3 className="font-semibold">{f.title}</h3>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">{f.desc}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. FAQ */}
      <section id="faq" className="py-16 px-4 sm:px-6 border-t border-slate-200/70 dark:border-slate-800/70">
        <div className="max-w-3xl mx-auto space-y-6">
          <h2 className="text-3xl font-bold tracking-tight text-center">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => (
              <Card key={item.q} className="overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-medium text-sm sm:text-base cursor-pointer"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-muted transition-transform ${
                      openFaq === idx ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-muted leading-relaxed border-t border-slate-200/70 dark:border-slate-800/70 pt-3">
                    {item.a}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 10. Footer */}
      <footer className="mt-auto border-t border-slate-200 dark:border-slate-800 py-10 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-indigo-400" />
            <span className="font-semibold text-slate-900 dark:text-slate-100">INTERVIEWIQ</span>
            <span>— Practise Like It&apos;s Real. Perform With Confidence.</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/login" className="hover:text-indigo-400">Sign In</Link>
            <Link href="/register" className="hover:text-indigo-400">Create Account</Link>
            <Link href="/dashboard" className="hover:text-indigo-400">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
