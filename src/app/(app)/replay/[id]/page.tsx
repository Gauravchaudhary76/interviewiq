"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Video, Trash2, ArrowLeft, Clock, MessageSquare } from "lucide-react";
import { AlertBanner, Badge, Button, Card, Skeleton } from "@/components/ui/primitives";
import { formatDuration } from "@/lib/utils";

interface ReplaySession {
  id: string;
  title: string;
  mode: string;
  durationSeconds: number;
  recording: { id: string; fileSize: number; durationSeconds: number } | null;
  transcript: Array<{
    id: string;
    speaker: string;
    stage: string;
    content: string;
    timestampSec: number;
    markerLabel: string | null;
    markerSentiment: string | null;
  }>;
  report: {
    id: string;
    timelineMarkers: Array<{
      timestampSec: number;
      label: string;
      sentiment: string;
      detail: string;
    }>;
  } | null;
}

export default function InterviewReplayPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const initialT = Number(searchParams.get("t") ?? 0);

  const [session, setSession] = useState<ReplaySession | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSec, setActiveSec] = useState(initialT);
  const [deletedMsg, setDeletedMsg] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    fetch(`/api/interviews/${params.id}`)
      .then((r) => r.json())
      .then((d) => setSession(d.session ?? null))
      .finally(() => setLoading(false));
  }, [params.id]);

  function seekTo(sec: number) {
    setActiveSec(sec);
    if (videoRef.current) {
      videoRef.current.currentTime = sec;
      videoRef.current.play().catch(() => {});
    }
  }

  async function handleDeleteRecording() {
    if (!session?.recording) return;
    if (!confirm("Delete this saved interview video recording permanently?")) return;
    const res = await fetch(`/api/recordings/${session.recording.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSession({ ...session, recording: null });
      setDeletedMsg("Recording deleted from server storage.");
    }
  }

  if (loading) return <Skeleton className="h-[75vh]" />;
  if (!session) return <Card className="p-8 text-center">Interview session not found.</Card>;

  const markers = session.report?.timelineMarkers ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href={session.report ? `/reports/${session.report.id}` : "/history"} className="text-xs text-muted hover:text-indigo-400 inline-flex items-center gap-1">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Report
          </Link>
          <h1 className="text-2xl font-bold tracking-tight mt-1 flex items-center gap-2">
            <Video className="h-6 w-6 text-cyan-400" /> Replay: {session.title}
          </h1>
        </div>
        {session.recording && (
          <Button variant="danger" size="sm" onClick={handleDeleteRecording}>
            <Trash2 className="h-3.5 w-3.5" /> Delete Saved Recording
          </Button>
        )}
      </div>

      {deletedMsg && <AlertBanner tone="success" message={deletedMsg} />}

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Video & Markers */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="p-4">
            {session.recording ? (
              <video
                ref={videoRef}
                controls
                onTimeUpdate={(e) => setActiveSec(Math.floor(e.currentTarget.currentTime))}
                src={`/api/recordings/${session.recording.id}`}
                className="w-full rounded-xl bg-black aspect-video"
              />
            ) : (
              <div className="aspect-video rounded-xl bg-slate-900/80 border border-dashed border-slate-700 flex flex-col items-center justify-center p-6 text-center gap-2">
                <Video className="h-8 w-8 text-muted" />
                <p className="text-sm font-medium">No video recording saved for this session</p>
                <p className="text-xs text-muted">
                  Recording is opt-in before each interview. Click any timestamp below to inspect the synchronized transcript.
                </p>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-400" /> Clickable Feedback Timeline
            </h2>
            {markers.length === 0 ? (
              <p className="text-xs text-muted">No timeline markers available.</p>
            ) : (
              <div className="space-y-2">
                {markers.map((m, i) => (
                  <button
                    key={i}
                    onClick={() => seekTo(m.timestampSec)}
                    className="w-full text-left flex items-start justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-500/50 transition cursor-pointer"
                  >
                    <div>
                      <p className="text-xs font-semibold">{m.label}</p>
                      <p className="text-xs text-muted">{m.detail}</p>
                    </div>
                    <Badge tone={m.sentiment === "positive" ? "emerald" : m.sentiment === "warning" ? "amber" : "default"}>
                      {formatDuration(m.timestampSec)}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Synchronized Transcript */}
        <Card className="lg:col-span-6 p-5 space-y-3 max-h-[75vh] overflow-y-auto">
          <h2 className="font-semibold text-sm flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-cyan-400" /> Synchronized Transcript
          </h2>
          {session.transcript.map((t) => {
            const isActive = Math.abs(activeSec - t.timestampSec) <= 8;
            return (
              <div
                key={t.id}
                onClick={() => seekTo(t.timestampSec)}
                className={`rounded-xl p-3.5 text-sm border cursor-pointer transition ${
                  isActive
                    ? "border-indigo-500 bg-indigo-500/10"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between text-xs text-muted mb-1">
                  <span className="font-semibold">
                    {t.speaker === "AI" ? "AI Interviewer" : "Candidate"} • {t.stage.replace(/_/g, " ")}
                  </span>
                  <div className="flex items-center gap-2">
                    {t.markerLabel && <Badge tone="amber">{t.markerLabel}</Badge>}
                    <span className="font-mono">{formatDuration(t.timestampSec)}</span>
                  </div>
                </div>
                <p className="leading-relaxed">{t.content}</p>
              </div>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
