"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Upload,
  Sparkles,
  Trash2,
  AlertTriangle,
  Play,
  Save,
  RefreshCw,
  CheckCircle2,
  Building2,
  GitBranch,
} from "lucide-react";
import { GitHubPanel } from "@/components/github/github-panel";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from "@/components/ui/primitives";

interface ResumeRecord {
  id: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  targetCompany: string | null;
  jobDescription: string | null;
  createdAt: string;
  analysis: {
    personalInfo: {
      name?: string;
      email?: string;
      phone?: string;
      location?: string;
      summary?: string;
      links?: string[];
    };
    education: Array<{
      institution: string;
      degree: string;
      field?: string;
      period?: string;
      score?: string;
    }>;
    technicalSkills: string[];
    programmingLangs: string[];
    projects: Array<{
      name: string;
      description: string;
      techStack?: string[];
      concepts?: string[];
      questions?: string[];
    }>;
    internships: Array<{
      company: string;
      role: string;
      period?: string;
      highlights?: string[];
    }>;
    workExperience: Array<{
      company: string;
      role: string;
      period?: string;
      highlights?: string[];
    }>;
    certifications: string[];
    achievements: string[];
    toolsAndTech: string[];
    weakClaims: Array<{
      claim: string;
      issue: string;
      suggestedFollowUp: string;
    }>;
    generatedQuestions: Array<{
      topic: string;
      sourceItem: string;
      question: string;
      difficulty: string;
      followUpPrompt: string;
    }>;
    summaryFeedback: string | null;
    atsReadinessScore: number;
    analyzedWithAI: boolean;
  } | null;
}

export default function ResumeAnalysisPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"resume" | "github">("resume");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "github") {
      setActiveTab("github");
    }
  }, []);
  const [resumes, setResumes] = useState<ResumeRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [startingInterview, setStartingInterview] = useState(false);
  const [message, setMessage] = useState<{ tone: "info" | "warning" | "error" | "success"; text: string } | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [targetCompany, setTargetCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");

  // Editable extracted state
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editSkills, setEditSkills] = useState("");
  const [editLangs, setEditLangs] = useState("");
  const [editTools, setEditTools] = useState("");
  const [editCompany, setEditCompany] = useState("");
  const [editJd, setEditJd] = useState("");

  const active = resumes.find((r) => r.id === selectedId) ?? resumes[0] ?? null;

  async function loadResumes() {
    setLoading(true);
    try {
      const res = await fetch("/api/resumes");
      if (res.ok) {
        const data = await res.json();
        setResumes(data.resumes ?? []);
        if (data.resumes?.length && !selectedId) {
          setSelectedId(data.resumes[0].id);
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadResumes();
  }, []);

  useEffect(() => {
    if (!active) return;
    setEditName(active.analysis?.personalInfo?.name ?? "");
    setEditEmail(active.analysis?.personalInfo?.email ?? "");
    setEditSkills((active.analysis?.technicalSkills ?? []).join(", "));
    setEditLangs((active.analysis?.programmingLangs ?? []).join(", "));
    setEditTools((active.analysis?.toolsAndTech ?? []).join(", "));
    setEditCompany(active.targetCompany ?? "");
    setEditJd(active.jobDescription ?? "");
  }, [active?.id, active?.analysis?.analyzedWithAI]);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) {
      setMessage({ tone: "error", text: "Please choose a PDF or DOCX resume file." });
      return;
    }
    setUploading(true);
    setMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (targetCompany.trim()) fd.append("targetCompany", targetCompany.trim());
      if (jobDescription.trim()) fd.append("jobDescription", jobDescription.trim());

      const res = await fetch("/api/resumes", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Upload failed." });
        return;
      }
      setFile(null);
      await loadResumes();
      setSelectedId(data.resume.id);
      if (data.warning) {
        setMessage({ tone: "warning", text: data.warning });
      } else {
        setMessage({
          tone: "success",
          text: "Resume parsed and analyzed successfully with tailored interview questions!",
        });
      }
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveEdits() {
    if (!active) return;
    setSaving(true);
    setMessage(null);
    try {
      const splitList = (v: string) =>
        v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

      const res = await fetch(`/api/resumes/${active.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetCompany: editCompany.trim() || null,
          jobDescription: editJd.trim() || null,
          analysis: {
            personalInfo: {
              ...(active.analysis?.personalInfo ?? {}),
              name: editName.trim(),
              email: editEmail.trim(),
            },
            technicalSkills: splitList(editSkills),
            programmingLangs: splitList(editLangs),
            toolsAndTech: splitList(editTools),
          },
        }),
      });
      if (res.ok) {
        await loadResumes();
        setMessage({ tone: "success", text: "Saved your edits to resume analysis." });
      } else {
        const d = await res.json();
        setMessage({ tone: "error", text: d.error || "Failed to save edits." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleReanalyze() {
    if (!active) return;
    setAnalyzing(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/resumes/${active.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetCompany: editCompany.trim() || null,
          jobDescription: editJd.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({ tone: "error", text: data.error || "Analysis failed." });
        return;
      }
      await loadResumes();
      if (data.warning) {
        setMessage({ tone: "warning", text: data.warning });
      } else {
        setMessage({ tone: "success", text: "Regenerated AI questions and gap analysis!" });
      }
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
    if (res.ok) {
      if (selectedId === id) setSelectedId(null);
      await loadResumes();
    }
  }

  async function handleStartPersonalisedInterview() {
    if (!active) return;
    setStartingInterview(true);
    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Resume Interview${editCompany ? ` — ${editCompany}` : ""}`,
          mode: "RESUME",
          personality: "PROFESSIONAL",
          difficulty: "ADAPTIVE",
          durationMinutes: 25,
          targetCompany: editCompany.trim() || null,
          jobDescription: editJd.trim() || null,
          resumeId: active.id,
          voiceEnabled: true,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        router.push(`/interviews/${data.session.id}`);
      } else {
        setMessage({ tone: "error", text: data.error || "Could not start interview." });
      }
    } finally {
      setStartingInterview(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {activeTab === "resume" ? "Resume Intelligence Engine" : "GitHub Repository Intelligence"}
          </h1>
          <p className="text-sm text-muted mt-1">
            {activeTab === "resume"
              ? "Upload your PDF or DOCX resume to extract projects, spot vague claims, and generate targeted interview questions."
              : "Connect your GitHub account or import public repositories for codebase-aware deep-dive interviews."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 p-1 bg-white/70 dark:bg-[#090e1a]">
            <button
              type="button"
              onClick={() => setActiveTab("resume")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "resume"
                  ? "bg-indigo-600 text-white"
                  : "text-muted hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Resume
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("github")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "github"
                  ? "bg-indigo-600 text-white"
                  : "text-muted hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" /> GitHub Repos
            </button>
          </div>
          {activeTab === "resume" && active && (
            <Button onClick={handleStartPersonalisedInterview} disabled={startingInterview}>
              <Play className="h-4 w-4" />
              {startingInterview ? "Creating Room..." : "Start Personalised Interview"}
            </Button>
          )}
        </div>
      </div>

      {activeTab === "github" ? (
        <GitHubPanel />
      ) : (
        <>

      {message && <AlertBanner tone={message.tone} message={message.text} />}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Upload & Saved Resumes */}
        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-indigo-400" /> Upload Resume (PDF / DOCX)
            </h2>
            <form onSubmit={handleUpload} className="space-y-3.5">
              <input
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-muted file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-medium file:bg-indigo-600/15 file:text-indigo-400 hover:file:bg-indigo-600/25 cursor-pointer"
              />
              <Input
                placeholder="Target Company (optional, e.g. Google, Atlassian)"
                value={targetCompany}
                onChange={(e) => setTargetCompany(e.target.value)}
              />
              <Textarea
                rows={3}
                placeholder="Paste Job Description (optional) to tailor questions..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
              <Button type="submit" className="w-full" disabled={uploading}>
                {uploading ? "Parsing & Analyzing..." : "Upload & Analyze Resume"}
              </Button>
            </form>
          </Card>

          <Card className="p-5 space-y-3">
            <h3 className="font-semibold text-sm">Uploaded Resumes ({resumes.length})</h3>
            {resumes.length === 0 ? (
              <p className="text-xs text-muted">No resumes uploaded yet.</p>
            ) : (
              <div className="space-y-2">
                {resumes.map((r) => (
                  <div
                    key={r.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 cursor-pointer transition ${
                      active?.id === r.id
                        ? "border-indigo-500/50 bg-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-600"
                    }`}
                    onClick={() => setSelectedId(r.id)}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{r.fileName}</p>
                      <p className="text-[11px] text-muted uppercase">
                        {r.fileType} • {(r.fileSize / 1024).toFixed(0)} KB
                        {r.analysis?.analyzedWithAI ? " • AI Ready" : " • Basic Parse"}
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(r.id);
                      }}
                      className="p-1.5 text-muted hover:text-rose-400 rounded-lg"
                      title="Delete resume"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Active Resume Intelligence Dashboard */}
        <div className="lg:col-span-8 space-y-5">
          {!active ? (
            <EmptyState
              icon={FileText}
              title="Upload your resume to unlock tailored interviews"
              description="INTERVIEWIQ reads your projects, stack, internships, and achievements, flags weak claims, and crafts project-specific questions."
            />
          ) : (
            <>
              {/* Editable Details + JD Matching */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h2 className="font-semibold text-base">Extracted Profile &amp; Target Role</h2>
                    {active.analysis?.analyzedWithAI ? (
                      <Badge tone="emerald">
                        <CheckCircle2 className="h-3 w-3" /> AI Analyzed • ATS {active.analysis.atsReadinessScore}/100
                      </Badge>
                    ) : (
                      <Badge tone="amber">Basic Text Extraction</Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={handleSaveEdits} disabled={saving}>
                      <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Edits"}
                    </Button>
                    <Button size="sm" onClick={handleReanalyze} disabled={analyzing}>
                      <RefreshCw className={`h-3.5 w-3.5 ${analyzing ? "animate-spin" : ""}`} />{" "}
                      {analyzing ? "Analyzing..." : "Re-Run AI Analysis"}
                    </Button>
                  </div>
                </div>

                {active.analysis?.summaryFeedback && (
                  <p className="text-sm text-muted bg-slate-100 dark:bg-slate-900/70 rounded-xl p-3.5 border border-slate-200 dark:border-slate-800">
                    {active.analysis.summaryFeedback}
                  </p>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted font-medium">Candidate Name</label>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted font-medium">Email</label>
                    <Input value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted font-medium">Programming Languages (comma-separated)</label>
                    <Input value={editLangs} onChange={(e) => setEditLangs(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted font-medium">Tools &amp; Technologies</label>
                    <Input value={editTools} onChange={(e) => setEditTools(e.target.value)} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-muted font-medium">Technical Skills</label>
                    <Input value={editSkills} onChange={(e) => setEditSkills(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs text-muted font-medium flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" /> Target Company
                    </label>
                    <Input
                      placeholder="e.g. Microsoft, Razorpay, Amazon"
                      value={editCompany}
                      onChange={(e) => setEditCompany(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs text-muted font-medium">Target Job Description</label>
                    <Textarea
                      rows={3}
                      placeholder="Add or edit job description for tailored question generation..."
                      value={editJd}
                      onChange={(e) => setEditJd(e.target.value)}
                    />
                  </div>
                </div>
              </Card>

              {/* Projects, Experience & Education */}
              <div className="grid md:grid-cols-2 gap-5">
                <Card className="p-5 space-y-3">
                  <h3 className="font-semibold text-sm">
                    Projects ({active.analysis?.projects?.length ?? 0})
                  </h3>
                  {(active.analysis?.projects ?? []).length === 0 ? (
                    <p className="text-xs text-muted">Run AI analysis to extract structured project architecture &amp; questions.</p>
                  ) : (
                    <div className="space-y-3">
                      {active.analysis!.projects.map((proj, idx) => (
                        <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                          <p className="font-semibold text-sm">{proj.name}</p>
                          <p className="text-xs text-muted">{proj.description}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {(proj.techStack ?? []).map((t) => (
                              <Badge key={t} tone="indigo">{t}</Badge>
                            ))}
                          </div>
                          {proj.questions && proj.questions.length > 0 && (
                            <ul className="pt-1 space-y-1 text-xs text-slate-300">
                              {proj.questions.slice(0, 3).map((q, qi) => (
                                <li key={qi}>• {q}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                <Card className="p-5 space-y-3">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 text-amber-400" /> Weak or Vague Resume Claims (
                    {active.analysis?.weakClaims?.length ?? 0})
                  </h3>
                  {(active.analysis?.weakClaims ?? []).length === 0 ? (
                    <p className="text-xs text-muted">No unverified or vague claims flagged yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {active.analysis!.weakClaims.map((wc, idx) => (
                        <div key={idx} className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 space-y-1.5">
                          <p className="text-xs font-semibold text-amber-300">&ldquo;{wc.claim}&rdquo;</p>
                          <p className="text-xs text-muted">{wc.issue}</p>
                          <p className="text-xs text-indigo-300">
                            Likely Probe: {wc.suggestedFollowUp}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>

              {/* Generated Interview Questions */}
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-400" /> Generated Resume-Specific Interview Questions
                  </h3>
                  <Badge>{active.analysis?.generatedQuestions?.length ?? 0} questions</Badge>
                </div>
                {(active.analysis?.generatedQuestions ?? []).length === 0 ? (
                  <p className="text-sm text-muted">
                    Configure an AI provider key and click &ldquo;Re-Run AI Analysis&rdquo; to generate deep project &amp; skill questions.
                  </p>
                ) : (
                  <div className="grid gap-3">
                    {active.analysis!.generatedQuestions.map((gq, idx) => (
                      <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-indigo-400">
                            {gq.topic} • From: {gq.sourceItem}
                          </span>
                          <Badge tone={gq.difficulty === "HARD" ? "rose" : gq.difficulty === "EASY" ? "emerald" : "indigo"}>
                            {gq.difficulty}
                          </Badge>
                        </div>
                        <p className="text-sm font-medium">{gq.question}</p>
                        <p className="text-xs text-muted">Follow-up probe: {gq.followUpPrompt}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
}
