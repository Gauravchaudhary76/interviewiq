"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  GitBranch,
  Link2,
  FolderGit2,
  RefreshCw,
  Trash2,
  Play,
  ExternalLink,
  ShieldCheck,
  Database,
  Layers,
  FileCode2,
  Unplug,
} from "lucide-react";
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
} from "@/components/ui/primitives";

interface RepoAnalysis {
  programmingLanguages?: string[];
  frameworksAndTech?: string[];
  architectureSummary?: string;
  folderStructure?: Array<{ path: string; role: string }>;
  importantSourceFiles?: Array<{ filePath: string; responsibility: string }>;
  dependencies?: string[];
  databaseTech?: string[];
  implementationPatterns?: string[];
  projectComplexity?: { level: string; justification: string };
  howItWorks?: string;
  generatedQuestions?: Array<{
    category: string;
    question: string;
    referencedFiles?: string[];
    followUpPrompt: string;
  }>;
}

interface ImportedRepo {
  id: string;
  fullName: string;
  name: string;
  owner: string;
  htmlUrl: string;
  description: string | null;
  primaryLanguage: string | null;
  starsCount: number;
  sourceType: string;
  analyzedWithAI: boolean;
  analysis: RepoAnalysis;
}

interface RemoteRepo {
  id: number;
  fullName: string;
  description: string | null;
  primaryLanguage: string | null;
  isPrivate: boolean;
  starsCount: number;
}

export function GitHubPanel() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [connection, setConnection] = useState<{
    username: string;
    avatarUrl: string | null;
    profileUrl: string | null;
    scopes: string;
  } | null>(null);
  const [importedRepos, setImportedRepos] = useState<ImportedRepo[]>([]);
  const [remoteRepos, setRemoteRepos] = useState<RemoteRepo[]>([]);
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);

  const [repoUrl, setRepoUrl] = useState("");
  const [patInput, setPatInput] = useState("");
  const [showPatBox, setShowPatBox] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startingInterview, setStartingInterview] = useState(false);
  const [notice, setNotice] = useState<{ tone: "info" | "warning" | "error" | "success"; text: string } | null>(null);

  const activeRepo = importedRepos.find((r) => r.id === selectedRepoId) ?? importedRepos[0] ?? null;

  async function loadGitHub(fetchRemote = false) {
    setLoading(true);
    try {
      const res = await fetch(`/api/github${fetchRemote ? "?remote=1" : ""}`);
      if (res.ok) {
        const d = await res.json();
        setOauthConfigured(Boolean(d.oauthConfigured));
        setConnection(d.connection ?? null);
        setImportedRepos(d.importedRepos ?? []);
        if (d.remoteRepos) setRemoteRepos(d.remoteRepos);
        if (d.importedRepos?.length && !selectedRepoId) {
          setSelectedRepoId(d.importedRepos[0].id);
        }
        if (d.remoteError) {
          setNotice({ tone: "warning", text: d.remoteError });
        }
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadGitHub(true);
  }, []);

  async function handleConnectPat(e: React.FormEvent) {
    e.preventDefault();
    if (!patInput.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "connect_token", token: patInput.trim() }),
      });
      const d = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: d.error || "Failed to connect GitHub." });
        return;
      }
      setPatInput("");
      setShowPatBox(false);
      setNotice({ tone: "success", text: `Connected GitHub account @${d.connection.username}.` });
      await loadGitHub(true);
    } finally {
      setBusy(false);
    }
  }

  async function handleImportRepo(repoUrlOrSlug: string, sourceType: "oauth" | "public_url") {
    if (!repoUrlOrSlug.trim()) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import_repo", repoUrlOrSlug: repoUrlOrSlug.trim(), sourceType }),
      });
      const d = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: d.error || "Failed to analyze repository." });
        return;
      }
      setRepoUrl("");
      await loadGitHub(false);
      setSelectedRepoId(d.repository.id);
      if (d.warning) {
        setNotice({ tone: "warning", text: d.warning });
      } else {
        setNotice({
          tone: "success",
          text: `Analyzed ${d.repository.fullName} and generated codebase-grounded interview questions.`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReanalyze(repoId: string) {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/github", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reanalyze", repoId }),
      });
      const d = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: d.error || "Re-analysis failed." });
        return;
      }
      await loadGitHub(false);
      setNotice(
        d.warning
          ? { tone: "warning", text: d.warning }
          : { tone: "success", text: "Repository re-analyzed with updated AI insights." }
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRepo(repoId: string) {
    await fetch(`/api/github?repoId=${encodeURIComponent(repoId)}`, { method: "DELETE" });
    if (selectedRepoId === repoId) setSelectedRepoId(null);
    await loadGitHub(false);
  }

  async function handleDisconnect() {
    if (!confirm("Disconnect GitHub and remove all imported repository analyses?")) return;
    await fetch("/api/github?disconnect=1", { method: "DELETE" });
    setConnection(null);
    setRemoteRepos([]);
    setImportedRepos([]);
    setSelectedRepoId(null);
    setNotice({ tone: "info", text: "Disconnected GitHub and deleted imported repository data." });
  }

  async function handleStartRepoInterview() {
    if (!activeRepo) return;
    setStartingInterview(true);
    try {
      const res = await fetch("/api/interviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `Repo Deep-Dive — ${activeRepo.fullName}`,
          mode: "PROJECT_DEEP_DIVE",
          personality: "PROFESSIONAL",
          difficulty: "ADAPTIVE",
          durationMinutes: 25,
          githubRepoId: activeRepo.id,
          voiceEnabled: true,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        router.push(`/interviews/${d.session.id}`);
      } else {
        setNotice({ tone: "error", text: d.error || "Could not start interview." });
      }
    } finally {
      setStartingInterview(false);
    }
  }

  if (loading) return <Skeleton className="h-80" />;

  const analysis = activeRepo?.analysis ?? {};

  return (
    <div className="space-y-6">
      {notice && <AlertBanner tone={notice.tone} message={notice.text} />}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Connect GitHub + Import Public Repo + Imported List */}
        <div className="lg:col-span-4 space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-base flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-indigo-400" /> GitHub Connection
              </h2>
              <Badge tone="emerald">
                <ShieldCheck className="h-3 w-3" /> Read-Only
              </Badge>
            </div>

            {connection ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 dark:bg-slate-900 p-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {connection.avatarUrl && (
                      <img
                        src={connection.avatarUrl}
                        alt={connection.username}
                        className="h-8 w-8 rounded-full"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">@{connection.username}</p>
                      <p className="text-[11px] text-muted truncate">Scope: {connection.scopes}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={handleDisconnect} title="Disconnect GitHub">
                    <Unplug className="h-4 w-4 text-rose-400" />
                  </Button>
                </div>

                {remoteRepos.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-muted">
                      Select a Repository to Analyze ({remoteRepos.length})
                    </p>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                      {remoteRepos.map((rr) => (
                        <div
                          key={rr.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">{rr.fullName}</p>
                            <p className="text-[11px] text-muted">
                              {rr.primaryLanguage || "Code"} {rr.isPrivate ? "• Private" : "• Public"}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={busy}
                            onClick={() => handleImportRepo(rr.fullName, "oauth")}
                          >
                            Analyze
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs text-muted">
                  Connect your GitHub account (read-only) to browse repositories, or import any public repository URL below.
                </p>
                {oauthConfigured ? (
                  <a href="/api/github/oauth/start" className="block">
                    <Button className="w-full" size="sm">
                      <GitBranch className="h-4 w-4" /> Connect GitHub via OAuth
                    </Button>
                  </a>
                ) : (
                  <p className="text-[11px] text-amber-400">
                    GitHub OAuth App env vars are not configured on this server — use a read-only personal token or import any public repo URL below.
                  </p>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => setShowPatBox(!showPatBox)}
                >
                  {showPatBox ? "Hide Token Input" : "Connect with Read-Only Token"}
                </Button>
                {showPatBox && (
                  <form onSubmit={handleConnectPat} className="space-y-2 pt-1">
                    <Input
                      type="password"
                      placeholder="github_pat_... (read-only)"
                      value={patInput}
                      onChange={(e) => setPatInput(e.target.value)}
                    />
                    <Button type="submit" size="sm" className="w-full" disabled={busy}>
                      Save Encrypted Token
                    </Button>
                  </form>
                )}
              </div>
            )}
          </Card>

          {/* Import Public Repo by URL */}
          <Card className="p-5 space-y-3">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Link2 className="h-4 w-4 text-cyan-400" /> Import Public Repository URL
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleImportRepo(repoUrl, "public_url");
              }}
              className="space-y-2.5"
            >
              <Input
                placeholder="https://github.com/owner/repo or owner/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                required
              />
              <Button type="submit" size="sm" className="w-full" disabled={busy}>
                {busy ? "Inspecting & Analyzing..." : "Import & Analyze Repository"}
              </Button>
            </form>
            <p className="text-[11px] text-muted">
              Read-only inspection only. Downloaded repository code is never executed.
            </p>
          </Card>

          {/* Analyzed Repositories List */}
          <Card className="p-5 space-y-3">
            <h3 className="font-semibold text-sm">
              Analyzed Repositories ({importedRepos.length})
            </h3>
            {importedRepos.length === 0 ? (
              <p className="text-xs text-muted">No repositories imported yet.</p>
            ) : (
              <div className="space-y-2">
                {importedRepos.map((repo) => (
                  <div
                    key={repo.id}
                    onClick={() => setSelectedRepoId(repo.id)}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 cursor-pointer transition ${
                      activeRepo?.id === repo.id
                        ? "border-indigo-500/50 bg-indigo-500/10"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-600"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{repo.fullName}</p>
                      <p className="text-[11px] text-muted">
                        {repo.primaryLanguage || "Multi-language"} •{" "}
                        {repo.analyzedWithAI ? "AI Report Ready" : "Metadata Only"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteRepo(repo.id);
                      }}
                      className="p-1.5 text-muted hover:text-rose-400"
                      title="Delete repository analysis"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: Repository Analysis Report */}
        <div className="lg:col-span-8 space-y-5">
          {!activeRepo ? (
            <EmptyState
              icon={FolderGit2}
              title="Import a GitHub repository for codebase-aware interviews"
              description="Connect your GitHub account or paste any public repository URL. INTERVIEWIQ reads the file tree, dependencies, and key source files to craft realistic architecture and implementation questions."
            />
          ) : (
            <>
              <Card className="p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-bold text-lg">{activeRepo.fullName}</h2>
                      <a
                        href={activeRepo.htmlUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-indigo-400 inline-flex items-center gap-1 hover:underline"
                      >
                        View on GitHub <ExternalLink className="h-3 w-3" />
                      </a>
                      {analysis.projectComplexity && (
                        <Badge
                          tone={
                            analysis.projectComplexity.level === "HIGH"
                              ? "rose"
                              : analysis.projectComplexity.level === "MEDIUM"
                                ? "amber"
                                : "emerald"
                          }
                        >
                          Complexity: {analysis.projectComplexity.level}
                        </Badge>
                      )}
                    </div>
                    {activeRepo.description && (
                      <p className="text-xs text-muted mt-1">{activeRepo.description}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleReanalyze(activeRepo.id)}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />{" "}
                      Re-Analyze
                    </Button>
                    <Button
                      size="sm"
                      disabled={startingInterview}
                      onClick={handleStartRepoInterview}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {startingInterview ? "Starting..." : "Start Repo-Based Interview"}
                    </Button>
                  </div>
                </div>

                {analysis.howItWorks && (
                  <div className="rounded-xl bg-slate-100 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                    <p className="text-xs uppercase tracking-wider font-semibold text-indigo-400">
                      How This Project Works
                    </p>
                    <p className="text-sm leading-relaxed">{analysis.howItWorks}</p>
                  </div>
                )}

                {analysis.architectureSummary && (
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-muted flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-cyan-400" /> Architecture &amp; Patterns
                    </p>
                    <p className="text-sm text-muted leading-relaxed">{analysis.architectureSummary}</p>
                    {analysis.projectComplexity?.justification && (
                      <p className="text-xs text-muted italic">
                        {analysis.projectComplexity.justification}
                      </p>
                    )}
                  </div>
                )}

                <div className="grid sm:grid-cols-3 gap-4 pt-1">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted">Languages</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(analysis.programmingLanguages ?? []).map((l) => (
                        <Badge key={l} tone="indigo">{l}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted">Frameworks &amp; Tech</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(analysis.frameworksAndTech ?? []).map((f) => (
                        <Badge key={f} tone="cyan">{f}</Badge>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-muted flex items-center gap-1">
                      <Database className="h-3.5 w-3.5" /> Databases
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(analysis.databaseTech ?? []).length ? (
                        analysis.databaseTech!.map((db) => (
                          <Badge key={db} tone="emerald">{db}</Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted">None detected</span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>

              <div className="grid md:grid-cols-2 gap-5">
                <Card className="p-5 space-y-3">
                  <h3 className="font-semibold text-sm flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-indigo-400" /> Key Files &amp; Structure
                  </h3>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {(analysis.importantSourceFiles ?? []).map((f) => (
                      <div
                        key={f.filePath}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 text-xs"
                      >
                        <p className="font-mono font-semibold text-indigo-400 truncate">{f.filePath}</p>
                        <p className="text-muted mt-0.5">{f.responsibility}</p>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-5 space-y-3">
                  <h3 className="font-semibold text-sm">Dependencies &amp; Patterns</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(analysis.implementationPatterns ?? []).map((p) => (
                      <Badge key={p} tone="amber">{p}</Badge>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {(analysis.dependencies ?? []).slice(0, 18).map((dep) => (
                      <Badge key={dep}>{dep}</Badge>
                    ))}
                  </div>
                </Card>
              </div>

              <Card className="p-5 sm:p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-base">
                    Codebase-Specific Interview Questions ({analysis.generatedQuestions?.length ?? 0})
                  </h3>
                </div>
                {(analysis.generatedQuestions ?? []).length === 0 ? (
                  <p className="text-xs text-muted">
                    Configure an AI provider key in Settings → API Configuration and click Re-Analyze to generate file-grounded interview questions.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {analysis.generatedQuestions!.map((gq, i) => (
                      <div
                        key={i}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge tone="indigo">{gq.category.replace(/_/g, " ")}</Badge>
                          {(gq.referencedFiles ?? []).length > 0 && (
                            <span className="text-[11px] font-mono text-cyan-400">
                              Files: {gq.referencedFiles!.join(", ")}
                            </span>
                          )}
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
    </div>
  );
}
