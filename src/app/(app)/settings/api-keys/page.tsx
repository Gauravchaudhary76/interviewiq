"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, ShieldCheck, Trash2, CheckCircle2, Zap } from "lucide-react";
import { AlertBanner, Badge, Button, Card, Input, Skeleton } from "@/components/ui/primitives";

interface SavedConfig {
  id: string;
  provider: string;
  maskedKey: string;
  baseUrl: string | null;
  modelName: string | null;
  isActive: boolean;
}

interface SystemStatus {
  database: { mode: string; status: string };
  ai: { configured: boolean; provider: string | null; model: string | null; source: string | null };
  voice: { ttsMode: string; sttMode: string };
  codeExecution: {
    provider: string;
    remoteConfigured: boolean;
    localRuntimes: Record<string, boolean>;
  };
}

export default function ApiConfigurationPage() {
  const [configs, setConfigs] = useState<SavedConfig[]>([]);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);

  const [provider, setProvider] = useState("gemini");
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState("gemini-3.5-flash-lite");
  const [baseUrl, setBaseUrl] = useState("");

  async function loadAll() {
    setLoading(true);
    try {
      const [kRes, sRes] = await Promise.all([
        fetch("/api/config/keys"),
        fetch("/api/config/status"),
      ]);
      if (kRes.ok) {
        const d = await kRes.json();
        setConfigs(d.configs ?? []);
      }
      if (sRes.ok) setStatus(await sRes.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function onProviderChange(p: string) {
    setProvider(p);
    if (p === "gemini") setModelName("gemini-3.5-flash-lite");
    else if (p === "openai") setModelName("gpt-4.1-mini");
    else if (p === "anthropic") setModelName("claude-sonnet-4-20250514");
    else if (p === "openai-compatible") setModelName("llama-3.3-70b-versatile");
    else setModelName("");
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/config/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey,
          modelName,
          baseUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ tone: "error", text: data.error || "Failed to save key." });
        return;
      }
      setApiKey("");
      await loadAll();
      setNotice({ tone: "success", text: `${provider} API key encrypted and saved on the server.` });
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection() {
    setTesting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/config/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      });
      const data = await res.json();
      if (res.ok) {
        setNotice({
          tone: "success",
          text: `Live AI connection verified (${data.provider} / ${data.modelName}) → "${data.reply}"`,
        });
      } else {
        setNotice({ tone: "error", text: data.error || "Connection test failed." });
      }
    } finally {
      setTesting(false);
    }
  }

  async function handleDelete(p: string) {
    await fetch(`/api/config/keys?provider=${encodeURIComponent(p)}`, { method: "DELETE" });
    await loadAll();
  }

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <KeyRound className="h-6 w-6 text-indigo-400" /> API &amp; Integration Configuration
          </h1>
          <p className="text-sm text-muted mt-1">
            Keys are encrypted with AES-256-GCM on the server and never exposed to browser JavaScript.
          </p>
        </div>
        <Button variant="outline" onClick={handleTestConnection} disabled={testing}>
          <Zap className="h-4 w-4 text-amber-400" />
          {testing ? "Testing LLM..." : "Test Live AI Connection"}
        </Button>
      </div>

      {notice && <AlertBanner tone={notice.tone} message={notice.text} />}

      {/* Live Infrastructure Diagnostics */}
      {status && (
        <Card className="p-5 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <p className="text-xs text-muted">Primary LLM Engine</p>
            <Badge tone={status.ai.configured ? "emerald" : "amber"}>
              {status.ai.configured ? `${status.ai.provider} (${status.ai.model})` : "Not Configured"}
            </Badge>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted">Database Engine</p>
            <Badge tone="indigo">PostgreSQL ({status.database.mode})</Badge>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted">Voice Pipeline</p>
            <Badge tone="cyan">{status.voice.ttsMode}</Badge>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-muted">DSA Sandbox Runtimes</p>
            <div className="flex flex-wrap gap-1">
              {Object.entries(status.codeExecution.localRuntimes).map(([lang, ok]) => (
                <Badge key={lang} tone={ok ? "emerald" : "default"}>
                  {lang}: {ok ? "ready" : "missing"}
                </Badge>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Save Key Form */}
      <Card className="p-6 space-y-4">
        <h2 className="font-semibold text-base flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" /> Add or Update Provider Credentials
        </h2>
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-muted">Provider</label>
            <select
              value={provider}
              onChange={(e) => onProviderChange(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3.5 py-2.5 text-sm"
            >
              <option value="gemini">Google Gemini (AI Studio)</option>
              <option value="openai">OpenAI (LLM + Whisper + TTS)</option>
              <option value="anthropic">Anthropic Claude</option>
              <option value="openai-compatible">OpenAI-Compatible (Groq / OpenRouter / Ollama)</option>
              <option value="elevenlabs">ElevenLabs (Optional Voice TTS)</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Model ID (optional)</label>
            <Input
              placeholder="e.g. gemini-3.5-flash-lite"
              value={modelName}
              onChange={(e) => setModelName(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-medium text-muted">API Key</label>
            <Input
              type="password"
              required
              placeholder="Paste server-side API key..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
          </div>
          {provider === "openai-compatible" && (
            <div className="sm:col-span-2">
              <label className="text-xs font-medium text-muted">Base URL</label>
              <Input
                placeholder="https://api.groq.com/openai/v1"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
              />
            </div>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={saving}>
              {saving ? "Encrypting & Saving..." : "Save Encrypted Credentials"}
            </Button>
          </div>
        </form>
      </Card>

      {/* Stored Keys */}
      <Card className="p-6 space-y-3">
        <h3 className="font-semibold text-sm">Saved Server Credentials</h3>
        {configs.length === 0 ? (
          <p className="text-xs text-muted">
            No user-specific keys saved. Server environment variables (`.env`) will be used if configured.
          </p>
        ) : (
          <div className="space-y-2">
            {configs.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm capitalize">{c.provider}</span>
                    <Badge tone="emerald">
                      <CheckCircle2 className="h-3 w-3" /> Encrypted
                    </Badge>
                  </div>
                  <p className="text-xs text-muted font-mono">
                    {c.maskedKey} {c.modelName ? `• ${c.modelName}` : ""}
                  </p>
                </div>
                <button
                  onClick={() => handleDelete(c.provider)}
                  className="p-2 rounded-lg text-muted hover:text-rose-400 cursor-pointer"
                  title="Remove provider key"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
