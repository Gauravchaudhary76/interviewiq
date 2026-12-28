"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Settings, Trash2, KeyRound, Save, Volume2 } from "lucide-react";
import { AlertBanner, Button, Card, Input, Skeleton } from "@/components/ui/primitives";
import { useTheme } from "@/components/theme-provider";
import { VoiceModelSelect } from "@/components/voice/voice-select";
import { pickBestBrowserVoice } from "@/lib/voice/voices";

export default function SettingsPage() {
  const { setTheme } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const [prefTheme, setPrefTheme] = useState<"dark" | "light">("dark");
  const [defaultPersonality, setDefaultPersonality] = useState("PROFESSIONAL");
  const [defaultDurationMins, setDefaultDurationMins] = useState(25);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [preferredVoice, setPreferredVoice] = useState("auto");
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [silenceToleranceMs, setSilenceToleranceMs] = useState(2200);
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(30);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        const p = d.preferences;
        if (!p) return;
        setPrefTheme(p.theme === "light" ? "light" : "dark");
        setDefaultPersonality(p.defaultPersonality ?? "PROFESSIONAL");
        setDefaultDurationMins(p.defaultDurationMins ?? 25);
        setVoiceEnabled(Boolean(p.voiceEnabled));
        setPreferredVoice(p.preferredVoice ?? "auto");
        setSilenceToleranceMs(p.silenceToleranceMs ?? 2200);
        setDailyGoalMinutes(p.dailyGoalMinutes ?? 30);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme: prefTheme,
          defaultPersonality,
          defaultDurationMins: Number(defaultDurationMins),
          voiceEnabled,
          preferredVoice,
          silenceToleranceMs: Number(silenceToleranceMs),
          dailyGoalMinutes: Number(dailyGoalMinutes),
        }),
      });
      if (res.ok) {
        setTheme(prefTheme);
        setNotice({ tone: "success", text: "Preferences saved." });
      } else {
        setNotice({ tone: "error", text: "Failed to save settings." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewVoice() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPreviewingVoice(true);
    const sampleText =
      "Hello! Welcome to your mock interview on InterviewIQ. Walk me through a technical decision you are proud of.";

    try {
      if (!preferredVoice.startsWith("browser:")) {
        const res = await fetch("/api/voice/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: sampleText,
            personality: defaultPersonality,
            voiceId: preferredVoice,
          }),
        });
        if (res.ok) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onended = () => {
            setPreviewingVoice(false);
            URL.revokeObjectURL(url);
          };
          audio.onerror = () => {
            setPreviewingVoice(false);
            URL.revokeObjectURL(url);
          };
          await audio.play();
          return;
        }
      }

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(sampleText);
        const voices = window.speechSynthesis.getVoices();
        if (preferredVoice.startsWith("browser:") && preferredVoice !== "browser:default") {
          const targetUri = preferredVoice.slice("browser:".length);
          const match = voices.find((v) => v.voiceURI === targetUri || v.name === targetUri);
          if (match) utter.voice = match;
        } else {
          const best = pickBestBrowserVoice(
            defaultPersonality as "FRIENDLY" | "PROFESSIONAL" | "STRICT",
            voices
          );
          if (best) utter.voice = best;
        }
        utter.onend = () => setPreviewingVoice(false);
        utter.onerror = () => setPreviewingVoice(false);
        window.speechSynthesis.speak(utter);
        return;
      }
      setNotice({
        tone: "error",
        text: "Voice preview unavailable in this browser or missing provider API key.",
      });
    } catch {
      setNotice({ tone: "error", text: "Failed to preview voice." });
    }
    setPreviewingVoice(false);
  }

  async function handleDeleteData(scope: "recordings" | "history" | "resumes") {
    if (!confirm(`Permanently delete all ${scope}? This action cannot be undone.`)) return;
    const res = await fetch(`/api/settings?scope=${scope}`, { method: "DELETE" });
    if (res.ok) {
      setNotice({ tone: "success", text: `Deleted all ${scope}.` });
    } else {
      setNotice({ tone: "error", text: `Failed to delete ${scope}.` });
    }
  }

  if (loading) return <Skeleton className="h-96" />;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Settings className="h-6 w-6 text-indigo-400" /> Preferences &amp; Privacy Controls
          </h1>
          <p className="text-sm text-muted mt-1">
            Configure interview defaults, voice turn silence tolerance, theme, and data deletion controls.
          </p>
        </div>
        <Link href="/settings/api-keys">
          <Button variant="outline">
            <KeyRound className="h-4 w-4" /> API Configuration
          </Button>
        </Link>
      </div>

      {notice && <AlertBanner tone={notice.tone} message={notice.text} />}

      <Card className="p-6">
        <form onSubmit={handleSave} className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-muted">Appearance Theme</label>
            <select
              value={prefTheme}
              onChange={(e) => setPrefTheme(e.target.value as "dark" | "light")}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3.5 py-2.5 text-sm"
            >
              <option value="dark">Deep Navy Dark</option>
              <option value="light">Clean Light</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Default Interviewer Personality</label>
            <select
              value={defaultPersonality}
              onChange={(e) => setDefaultPersonality(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3.5 py-2.5 text-sm"
            >
              <option value="FRIENDLY">Friendly</option>
              <option value="PROFESSIONAL">Professional</option>
              <option value="STRICT">Strict</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Default Duration (minutes)</label>
            <Input
              type="number"
              min={10}
              max={90}
              value={defaultDurationMins}
              onChange={(e) => setDefaultDurationMins(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Daily Practice Goal (minutes)</label>
            <Input
              type="number"
              min={10}
              max={240}
              value={dailyGoalMinutes}
              onChange={(e) => setDailyGoalMinutes(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-muted">Voice Silence Tolerance (ms)</label>
            <Input
              type="number"
              min={1000}
              max={6000}
              step={200}
              value={silenceToleranceMs}
              onChange={(e) => setSilenceToleranceMs(Number(e.target.value))}
            />
          </div>
          <div className="flex items-center gap-2 pt-5">
            <input
              id="voiceEnabled"
              type="checkbox"
              checked={voiceEnabled}
              onChange={(e) => setVoiceEnabled(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
            <label htmlFor="voiceEnabled" className="text-sm">
              Enable interactive voice by default
            </label>
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-indigo-400" /> AI Interviewer Voice Model
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <VoiceModelSelect
                value={preferredVoice}
                onChange={setPreferredVoice}
                ariaLabel="Default AI Interviewer Voice Model"
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3.5 py-2.5 text-sm"
              />
              <Button
                type="button"
                variant="outline"
                onClick={handlePreviewVoice}
                disabled={previewingVoice}
              >
                <Volume2 className="h-4 w-4" /> {previewingVoice ? "Playing..." : "Preview Voice"}
              </Button>
            </div>
            <p className="text-[11px] text-muted">
              Gemini 2.5 Neural TTS voices use your configured Gemini API key. You can also switch voices mid-interview.
            </p>
          </div>
          <div className="sm:col-span-2 pt-2">
            <Button type="submit" disabled={saving}>
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6 space-y-4 border-rose-500/25">
        <h2 className="font-semibold text-base text-rose-400">Privacy &amp; Data Deletion Controls</h2>
        <p className="text-xs text-muted">
          Manage your stored files and interview records. Deletion removes database rows and local files permanently.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" size="sm" onClick={() => handleDeleteData("recordings")}>
            <Trash2 className="h-3.5 w-3.5 text-rose-400" /> Delete All Recordings
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleDeleteData("resumes")}>
            <Trash2 className="h-3.5 w-3.5 text-rose-400" /> Delete All Resumes
          </Button>
          <Button variant="danger" size="sm" onClick={() => handleDeleteData("history")}>
            <Trash2 className="h-3.5 w-3.5" /> Delete All Interview History
          </Button>
        </div>
      </Card>
    </div>
  );
}
