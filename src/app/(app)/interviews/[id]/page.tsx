"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  PhoneOff,
  Send,
  HelpCircle,
  Lightbulb,
  Hand,
  CheckCircle2,
  Code2,
  Clock,
  Sparkles,
} from "lucide-react";
import { AlertBanner, Badge, Button, Card, Skeleton, Textarea } from "@/components/ui/primitives";
import {
  CameraAnalyzer,
  ConsentModal,
  type CameraTelemetrySample,
} from "@/components/interview/camera-analyzer";
import {
  SystemDesignCanvas,
  type WhiteboardPayload,
} from "@/components/interview/system-design-canvas";
import { formatDuration } from "@/lib/utils";
import { VoiceModelSelect } from "@/components/voice/voice-select";

interface TranscriptItem {
  id?: string;
  speaker: "AI" | "CANDIDATE" | "SYSTEM";
  stage: string;
  content: string;
  timestampSec: number;
}

interface SessionDetail {
  id: string;
  title: string;
  mode: string;
  personality: "FRIENDLY" | "PROFESSIONAL" | "STRICT";
  difficulty: string;
  status: string;
  currentStage: string;
  stagePlan: string[];
  completedStages: string[];
  currentTopic: string | null;
  candidateNotes: string | null;
  whiteboardData: WhiteboardPayload | null;
  durationSeconds: number;
  codingProblem: { slug: string; title: string } | null;
  config: {
    durationMinutes: number;
    learningMode: boolean;
    targetRole: string | null;
    targetCompany: string | null;
  };
  transcript: TranscriptItem[];
  report: { id: string } | null;
}

const IDENTITY_MAP = {
  FRIENDLY: { name: "Aarav Mehta", role: "Senior Software Engineer & Mentor", initials: "AM" },
  PROFESSIONAL: { name: "Elena Vance", role: "Engineering Hiring Manager", initials: "EV" },
  STRICT: { name: "Vikram Khanna", role: "Principal Staff Engineer", initials: "VK" },
};

export default function LiveInterviewRoomPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const sessionId = params.id;

  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiMissingConfig, setAiMissingConfig] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [currentStage, setCurrentStage] = useState("WELCOME");
  const [completedStages, setCompletedStages] = useState<string[]>([]);
  const [currentTopic, setCurrentTopic] = useState("Introduction");
  const [streamingAiText, setStreamingAiText] = useState("");
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);

  const [draftText, setDraftText] = useState("");
  const [notes, setNotes] = useState("");
  const [whiteboard, setWhiteboard] = useState<WhiteboardPayload>({
    nodes: [],
    edges: [],
    notes: "",
  });

  // Timing & Pause
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [completing, setCompleting] = useState(false);

  // Consent, Voice, Camera, Recording
  const [showConsent, setShowConsent] = useState(false);
  const [micEnabled, setMicEnabled] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [recordingEnabled, setRecordingEnabled] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [speakerVolume, setSpeakerVolume] = useState(0.9);
  const [selectedVoice, setSelectedVoice] = useState<string>("auto");
  const [voiceDiag, setVoiceDiag] = useState<string>("Voice ready");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [learningCoachNote, setLearningCoachNote] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const answerStartRef = useRef<number>(Date.now());
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const elapsedRef = useRef(0);
  elapsedRef.current = elapsedSec;

  const loadSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/interviews/${sessionId}`);
      if (!res.ok) {
        setError("Interview session not found.");
        return;
      }
      const data = await res.json();
      const s: SessionDetail = data.session;
      setSession(s);
      setTranscript(s.transcript ?? []);
      setCurrentStage(s.currentStage);
      setCompletedStages(Array.isArray(s.completedStages) ? s.completedStages : []);
      setCurrentTopic(s.currentTopic ?? s.mode);
      setNotes(s.candidateNotes ?? "");
      setElapsedSec(s.durationSeconds ?? 0);
      if (s.whiteboardData && Array.isArray(s.whiteboardData.nodes)) {
        setWhiteboard(s.whiteboardData);
      }
      if (s.status === "COMPLETED" && s.report) {
        router.replace(`/reports/${s.report.id}`);
        return;
      }
      if (s.status === "CONFIGURED" && (s.transcript?.length ?? 0) === 0) {
        setShowConsent(true);
      }
    } finally {
      setLoading(false);
    }
  }, [sessionId, router]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  // Load user's saved default voice preference
  useEffect(() => {
    fetch("/api/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.preference?.preferredVoice) {
          setSelectedVoice(data.preference.preferredVoice);
        }
      })
      .catch(() => undefined);
  }, []);

  // Interview Timer
  useEffect(() => {
    if (!session || isPaused || showConsent || session.status === "COMPLETED") return;
    const t = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [session, isPaused, showConsent]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, streamingAiText]);

  // Barge-in / Stop AI Speech
  const interruptAiSpeech = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsAiSpeaking(false);
  }, []);

  // Speak AI text via selected server voice model or browser SpeechSynthesis fallback
  const speakAiText = useCallback(
    async (
      text: string,
      personality: "FRIENDLY" | "PROFESSIONAL" | "STRICT",
      overrideVoiceId?: string
    ) => {
      if (speakerMuted || !text.trim()) return;
      interruptAiSpeech();
      setIsAiSpeaking(true);

      const activeVoiceId = overrideVoiceId ?? selectedVoice;

      if (!activeVoiceId.startsWith("browser:")) {
        try {
          const ttsRes = await fetch("/api/voice/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, personality, voiceId: activeVoiceId }),
          });
          if (ttsRes.ok) {
            const blob = await ttsRes.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.volume = speakerVolume;
            audioRef.current = audio;
            audio.onended = () => {
              setIsAiSpeaking(false);
              URL.revokeObjectURL(url);
            };
            audio.onerror = () => {
              setIsAiSpeaking(false);
              URL.revokeObjectURL(url);
            };
            await audio.play();
            return;
          }
        } catch {
          // fallback to browser speechSynthesis
        }
      }

      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(text);
        utter.volume = speakerVolume;
        utter.rate = personality === "STRICT" ? 1.06 : personality === "FRIENDLY" ? 0.98 : 1.0;
        utter.pitch = personality === "FRIENDLY" ? 1.05 : personality === "STRICT" ? 0.92 : 1.0;
        if (activeVoiceId.startsWith("browser:") && activeVoiceId !== "browser:default") {
          const targetUri = activeVoiceId.slice("browser:".length);
          const match = window.speechSynthesis
            .getVoices()
            .find((v) => v.voiceURI === targetUri || v.name === targetUri);
          if (match) utter.voice = match;
        }
        utter.onend = () => setIsAiSpeaking(false);
        utter.onerror = () => setIsAiSpeaking(false);
        window.speechSynthesis.speak(utter);
      } else {
        setIsAiSpeaking(false);
      }
    },
    [interruptAiSpeech, selectedVoice, speakerMuted, speakerVolume]
  );

  // Voice Input: Web Speech API + Web Audio RMS VAD meter
  useEffect(() => {
    if (!micEnabled || micMuted || isPaused) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      setVoiceLevel(0);
      return;
    }

    let stopped = false;
    let audioCtx: AudioContext | null = null;
    let micStream: MediaStream | null = null;
    let raf = 0;

    // 1. Setup AudioContext RMS meter
    if (navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ audio: true })
        .then((stream) => {
          if (stopped) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          micStream = stream;
          audioCtx = new AudioContext();
          const src = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          src.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const loop = () => {
            if (stopped) return;
            analyser.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b, 0) / data.length;
            const norm = Math.min(100, Math.round((avg / 128) * 100));
            setVoiceLevel(norm);
            raf = requestAnimationFrame(loop);
          };
          raf = requestAnimationFrame(loop);
        })
        .catch(() => {
          setVoiceDiag("Microphone permission denied — text response fallback active.");
        });
    }

    // 2. Setup SpeechRecognition
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceDiag("Browser SpeechRecognition unavailable — use text input or upload audio.");
    } else {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      recognitionRef.current = rec;

      rec.onstart = () => {
        setIsListening(true);
        setVoiceDiag("Listening (live subtitles & VAD active)");
      };
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        // Barge-in: if candidate starts speaking while AI is talking, stop AI speech naturally
        if (isAiSpeaking) {
          interruptAiSpeech();
        }
        let finalSeg = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalSeg += event.results[i][0].transcript + " ";
          }
        }
        if (finalSeg.trim()) {
          setDraftText((prev) => (prev ? `${prev.trim()} ${finalSeg.trim()}` : finalSeg.trim()));
        }
      };
      rec.onerror = () => {
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
        if (!stopped && micEnabled && !micMuted && !isPaused) {
          try {
            rec.start();
          } catch {
            // ignore restart race
          }
        }
      };

      try {
        rec.start();
      } catch {
        // ignore
      }
    }

    return () => {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (micStream) micStream.getTracks().forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
    };
  }, [micEnabled, micMuted, isPaused]);

  // Turn Submission with SSE Streaming
  const sendTurn = useCallback(
    async (
      action: "start" | "answer" | "repeat" | "clarify" | "hint" | "silence" | "wrap_up",
      messageText = "",
      inputMode: "voice" | "text" = "text"
    ) => {
      if (!session || isAiThinking) return;
      interruptAiSpeech();
      setError(null);
      setAiMissingConfig(false);
      setLearningCoachNote(null);

      const cleanMsg = messageText.trim();
      const answerDur = Math.max(
        3,
        Math.round((Date.now() - answerStartRef.current) / 1000)
      );

      if ((action === "answer" || action === "clarify" || action === "hint") && cleanMsg) {
        setTranscript((prev) => [
          ...prev,
          {
            speaker: "CANDIDATE",
            stage: currentStage,
            content: cleanMsg,
            timestampSec: elapsedRef.current,
          },
        ]);
        setDraftText("");
      }

      setIsAiThinking(true);
      setStreamingAiText("");

      try {
        const res = await fetch(`/api/interviews/${sessionId}/turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            message: cleanMsg,
            inputMode,
            elapsedSeconds: elapsedRef.current,
            answerDurationSeconds: answerDur,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data.error === "AI_NOT_CONFIGURED") {
            setAiMissingConfig(true);
            setError(data.message);
          } else {
            setError(data.error || "Failed to get interviewer response.");
          }
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) return;
        const decoder = new TextDecoder();
        let buffer = "";
        let finalReply = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split("\n\n");
          buffer = parts.pop() ?? "";

          for (const part of parts) {
            const line = part.trim();
            if (!line.startsWith("data:")) continue;
            const payload = JSON.parse(line.replace(/^data:\s*/, ""));
            if (payload.type === "delta") {
              finalReply += payload.text;
              setStreamingAiText(finalReply);
            } else if (payload.type === "done") {
              const replyText = payload.fullText || finalReply;
              setStreamingAiText("");
              setTranscript((prev) => [
                ...prev,
                {
                  speaker: "AI",
                  stage: payload.stage,
                  content: replyText,
                  timestampSec: elapsedRef.current,
                },
              ]);
              setCurrentStage(payload.stage);
              setCompletedStages(payload.completedStages ?? []);
              setCurrentTopic(payload.currentTopic ?? currentTopic);
              if (payload.learningFeedback?.internalNote) {
                setLearningCoachNote(
                  `Learning Mode Note (${payload.learningFeedback.verdict}): ${payload.learningFeedback.internalNote}`
                );
              }
              answerStartRef.current = Date.now();
              speakAiText(replyText, session.personality);
            } else if (payload.type === "error") {
              setError(payload.error || "Streaming error.");
            }
          }
        }
      } finally {
        setIsAiThinking(false);
      }
    },
    [session, sessionId, isAiThinking, currentStage, currentTopic, interruptAiSpeech, speakAiText]
  );

  async function handleConsentConfirm(opts: {
    camera: boolean;
    mic: boolean;
    recording: boolean;
  }) {
    setShowConsent(false);
    setCameraEnabled(opts.camera);
    setMicEnabled(opts.mic);
    setRecordingEnabled(opts.recording);

    await fetch(`/api/interviews/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        consentCamera: opts.camera,
        consentMic: opts.mic,
        consentRecording: opts.recording,
      }),
    });

    if (transcript.length === 0) {
      sendTurn("start");
    }
  }

  function handleStreamReady(stream: MediaStream | null) {
    if (!stream || !recordingEnabled) return;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") return;
    try {
      recordedChunksRef.current = [];
      const mr = new MediaRecorder(stream, { mimeType: "video/webm" });
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      mr.start(2000);
      mediaRecorderRef.current = mr;
    } catch {
      // ignore unsupported MediaRecorder codec
    }
  }

  async function handleCameraTelemetry(sample: CameraTelemetrySample) {
    await fetch(`/api/interviews/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        observationEvent: {
          timestampSec: sample.timestampSec,
          source: "CAMERA",
          signalType: sample.signalType,
          value: sample.value,
          numericValue: sample.numericValue,
          note: sample.note,
        },
      }),
    }).catch(() => {});
  }

  async function handleSaveNotesAndWhiteboard(nextWb?: WhiteboardPayload) {
    await fetch(`/api/interviews/${sessionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        candidateNotes: notes,
        whiteboardData: nextWb ?? whiteboard,
        durationSeconds: elapsedSec,
      }),
    }).catch(() => {});
  }

  async function handleEndInterview() {
    if (!session || completing) return;
    setCompleting(true);
    interruptAiSpeech();

    try {
      // Stop and upload optional consented recording
      if (
        recordingEnabled &&
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        await new Promise<void>((resolve) => {
          const mr = mediaRecorderRef.current!;
          mr.onstop = () => resolve();
          mr.stop();
        });
        const blob = new Blob(recordedChunksRef.current, { type: "video/webm" });
        if (blob.size > 0) {
          const fd = new FormData();
          fd.append("file", blob, "interview.webm");
          fd.append("sessionId", sessionId);
          fd.append("consentVerified", "true");
          fd.append("durationSeconds", String(elapsedSec));
          await fetch("/api/recordings", { method: "POST", body: fd });
        }
      }

      await handleSaveNotesAndWhiteboard();
      const res = await fetch(`/api/interviews/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ durationSeconds: elapsedSec }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || data.error || "Could not finalize report.");
        setCompleting(false);
        return;
      }
      router.push(`/reports/${data.report.id}`);
    } catch {
      setError("Failed to generate performance report.");
      setCompleting(false);
    }
  }

  if (loading || !session) {
    return <Skeleton className="h-[75vh] w-full" />;
  }

  const persona = IDENTITY_MAP[session.personality];
  const lastAiEntry = [...transcript].reverse().find((t) => t.speaker === "AI");
  const activeQuestionText = streamingAiText || lastAiEntry?.content || "Ready to begin your interview...";

  return (
    <div className="space-y-4">
      <ConsentModal
        open={showConsent}
        onConfirm={handleConsentConfirm}
        onCancel={() => handleConsentConfirm({ camera: false, mic: false, recording: false })}
      />

      {error && (
        <AlertBanner
          tone={aiMissingConfig ? "warning" : "error"}
          title={aiMissingConfig ? "AI Key Required" : "Interview Notice"}
          message={error}
          action={
            aiMissingConfig ? (
              <Link href="/settings/api-keys">
                <Button size="sm">Configure API Key</Button>
              </Link>
            ) : undefined
          }
        />
      )}

      {learningCoachNote && (
        <AlertBanner tone="info" title="Learning Mode Feedback" message={learningCoachNote} />
      )}

      {/* 3-Column Realistic Interview Room */}
      <div className="grid lg:grid-cols-12 gap-4">
        {/* LEFT SECTION: AI Interviewer Profile & Status */}
        <Card className="lg:col-span-3 p-4 space-y-4 h-fit">
          <div className="flex items-center gap-3">
            <div
              className={`h-12 w-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500 flex items-center justify-center text-white font-bold text-base shadow-lg ${
                isAiSpeaking ? "ring-4 ring-indigo-500/40 animate-pulse" : ""
              }`}
            >
              {persona.initials}
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{persona.name}</p>
              <p className="text-xs text-muted truncate">{persona.role}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Badge tone={session.personality === "STRICT" ? "rose" : session.personality === "FRIENDLY" ? "emerald" : "indigo"}>
              {session.personality}
            </Badge>
            <Badge tone="cyan">{session.mode.replace(/_/g, " ")}</Badge>
            {session.config.learningMode && <Badge tone="amber">Learning Mode</Badge>}
          </div>

          <div className="rounded-xl bg-slate-100 dark:bg-slate-900/80 p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Current Stage</span>
              <span className="font-semibold text-indigo-400">
                {currentStage.replace(/_/g, " ")}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted">Audio Status</span>
              <span className="font-medium">
                {isAiSpeaking ? "AI Speaking" : isAiThinking ? "AI Thinking..." : isListening ? "Listening" : "Text / Standby"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> Timer
              </span>
              <span className="font-mono font-semibold">
                {formatDuration(elapsedSec)} / {session.config.durationMinutes}:00
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-muted flex items-center gap-1">
                <Volume2 className="h-3.5 w-3.5 text-indigo-400" /> Voice Model
              </label>
              <button
                type="button"
                onClick={() =>
                  speakAiText(
                    `Hello! I am ${persona.name}, and I will be conducting your interview today.`,
                    session.personality,
                    selectedVoice
                  )
                }
                className="text-[11px] font-medium text-indigo-400 hover:text-indigo-300"
              >
                Preview
              </button>
            </div>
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
              ariaLabel="Interviewer Voice Model"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-2.5 py-2 text-xs"
            />
          </div>

          {session.mode === "DSA" && session.codingProblem && (
            <Link href={`/dsa/${session.codingProblem.slug}?sessionId=${sessionId}`}>
              <Button variant="outline" size="sm" className="w-full">
                <Code2 className="h-4 w-4 text-emerald-400" /> Open DSA Coding IDE
              </Button>
            </Link>
          )}

          {transcript.length === 0 && (
            <Button className="w-full" onClick={() => sendTurn("start")} disabled={isAiThinking}>
              <Sparkles className="h-4 w-4" /> Begin Interview
            </Button>
          )}
        </Card>

        {/* CENTRE SECTION: Camera, Current Question, Live Subtitles & Response */}
        <div className="lg:col-span-6 space-y-4">
          <CameraAnalyzer
            enabled={cameraEnabled}
            recordingEnabled={recordingEnabled}
            elapsedSeconds={elapsedSec}
            onTelemetry={handleCameraTelemetry}
            onStreamReady={handleStreamReady}
          />

          {/* Current Question / Real-time Subtitle */}
          <Card className="p-4 sm:p-5 border-indigo-500/30 bg-gradient-to-br from-indigo-500/5 to-cyan-500/5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">
                Active Question &amp; Live Subtitles
              </span>
              {isAiSpeaking && (
                <Button size="sm" variant="danger" onClick={interruptAiSpeech}>
                  <Hand className="h-3.5 w-3.5" /> Interrupt AI
                </Button>
              )}
            </div>
            <p className="text-sm sm:text-base font-medium leading-relaxed">
              {activeQuestionText}
            </p>
          </Card>

          {session.mode === "SYSTEM_DESIGN" && (
            <SystemDesignCanvas
              value={whiteboard}
              onChange={(next) => {
                setWhiteboard(next);
                clearTimeout(silenceTimerRef.current ?? undefined);
                silenceTimerRef.current = setTimeout(() => {
                  handleSaveNotesAndWhiteboard(next);
                }, 800);
              }}
            />
          )}

          {/* Conversation History */}
          <Card className="p-4 space-y-3 max-h-72 overflow-y-auto">
            {transcript.length === 0 && !streamingAiText ? (
              <p className="text-xs text-muted text-center py-6">
                Conversation transcript will appear here turn by turn.
              </p>
            ) : (
              transcript.map((item, idx) => (
                <div
                  key={item.id ?? idx}
                  className={`rounded-xl p-3 text-sm ${
                    item.speaker === "AI"
                      ? "bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800"
                      : "bg-indigo-500/10 border border-indigo-500/20 ml-6"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-muted mb-1">
                    <span className="font-semibold">
                      {item.speaker === "AI" ? persona.name : "You"}
                    </span>
                    <span className="font-mono">{formatDuration(item.timestampSec)}</span>
                  </div>
                  <p className="leading-relaxed">{item.content}</p>
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </Card>

          {/* Voice Activity & Candidate Answer Input */}
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-muted">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    isListening ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                  }`}
                />
                <span>{voiceDiag}</span>
              </div>
              {micEnabled && (
                <div className="w-24 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${voiceLevel}%` }}
                  />
                </div>
              )}
            </div>

            <Textarea
              rows={3}
              placeholder="Speak into your microphone or type your response here..."
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              disabled={isPaused || isAiThinking}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isAiThinking}
                  onClick={() =>
                    sendTurn("clarify", draftText || "Could you clarify what scope you want me to focus on?", "text")
                  }
                >
                  <HelpCircle className="h-3.5 w-3.5" /> Clarify
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isAiThinking}
                  onClick={() => sendTurn("hint", draftText, "text")}
                >
                  <Lightbulb className="h-3.5 w-3.5" /> Ask Hint
                </Button>
              </div>
              <Button
                type="button"
                disabled={!draftText.trim() || isAiThinking || isPaused}
                onClick={() => sendTurn("answer", draftText, micEnabled ? "voice" : "text")}
              >
                <Send className="h-4 w-4" /> {isAiThinking ? "Interviewer Thinking..." : "Submit Answer"}
              </Button>
            </div>
          </Card>
        </div>

        {/* RIGHT SECTION: Progress, Stages, Evaluation Categories & Notes */}
        <Card className="lg:col-span-3 p-4 space-y-4 h-fit">
          <div>
            <h3 className="font-semibold text-sm">Interview Progress</h3>
            <p className="text-xs text-muted mt-0.5">Topic: {currentTopic}</p>
          </div>

          <div className="space-y-1.5">
            {(session.stagePlan ?? []).map((st) => {
              const done = completedStages.includes(st);
              const active = st === currentStage;
              return (
                <div
                  key={st}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                    active
                      ? "bg-indigo-500/15 text-indigo-300 font-semibold border border-indigo-500/30"
                      : done
                        ? "text-emerald-400"
                        : "text-muted"
                  }`}
                >
                  <span className="truncate">{st.replace(/_/g, " ")}</span>
                  {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                </div>
              );
            })}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs font-semibold">Evaluation Rubric</p>
            <div className="flex flex-wrap gap-1.5">
              {["Technical Accuracy", "Depth & Trade-offs", "Clarity", "Structure"].map((cat) => (
                <Badge key={cat}>{cat}</Badge>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold">Scratchpad Notes</p>
              <button
                type="button"
                onClick={() => handleSaveNotesAndWhiteboard()}
                className="text-[11px] text-indigo-400 hover:underline cursor-pointer"
              >
                Save
              </button>
            </div>
            <Textarea
              rows={4}
              placeholder="Jot down architecture notes, complexities, or questions to ask..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => handleSaveNotesAndWhiteboard()}
            />
          </div>
        </Card>
      </div>

      {/* BOTTOM CONTROLS BAR */}
      <Card className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3 sticky bottom-3 z-20 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={micEnabled && !micMuted ? "primary" : "outline"}
            onClick={() => {
              if (!micEnabled) setMicEnabled(true);
              else setMicMuted(!micMuted);
            }}
          >
            {micEnabled && !micMuted ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
            {micEnabled && !micMuted ? "Mic On" : "Mic Muted"}
          </Button>

          <Button
            size="sm"
            variant={cameraEnabled ? "primary" : "outline"}
            onClick={() => setCameraEnabled(!cameraEnabled)}
          >
            {cameraEnabled ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
            {cameraEnabled ? "Camera On" : "Camera Off"}
          </Button>

          <div className="flex items-center gap-1.5 px-2">
            <button
              type="button"
              onClick={() => {
                if (!speakerMuted) interruptAiSpeech();
                setSpeakerMuted(!speakerMuted);
              }}
              className="p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
              title="Mute/Unmute AI voice"
            >
              {speakerMuted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.1}
              value={speakerMuted ? 0 : speakerVolume}
              onChange={(e) => {
                setSpeakerMuted(false);
                setSpeakerVolume(Number(e.target.value));
              }}
              className="w-16 accent-indigo-500"
              aria-label="Speaker volume"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsPaused(!isPaused)}
          >
            {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {isPaused ? "Resume" : "Pause"}
          </Button>

          <Button
            size="sm"
            variant="outline"
            disabled={isAiThinking}
            onClick={() => sendTurn("repeat")}
          >
            <RotateCcw className="h-4 w-4" /> Repeat Question
          </Button>

          <Button
            size="sm"
            variant="danger"
            disabled={completing}
            onClick={handleEndInterview}
          >
            <PhoneOff className="h-4 w-4" />
            {completing ? "Generating Report..." : "End & Evaluate"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
