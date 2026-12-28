"use client";

import React, { useEffect, useRef, useState } from "react";
import { Video, VideoOff, ShieldAlert, Eye } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui/primitives";

export interface CameraTelemetrySample {
  timestampSec: number;
  signalType: "CAMERA_FACING" | "POSTURE" | "MOVEMENT" | "PRESENCE";
  value: string;
  numericValue: number;
  note: string;
}

export function CameraAnalyzer({
  enabled,
  recordingEnabled,
  elapsedSeconds,
  onTelemetry,
  onStreamReady,
}: {
  enabled: boolean;
  recordingEnabled: boolean;
  elapsedSeconds: number;
  onTelemetry: (sample: CameraTelemetrySample) => void;
  onStreamReady?: (stream: MediaStream | null) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const elapsedRef = useRef(elapsedSeconds);
  elapsedRef.current = elapsedSeconds;

  const [statusMsg, setStatusMsg] = useState<string>("Camera off");
  const [liveCue, setLiveCue] = useState<{
    presence: string;
    facing: string;
    stability: string;
  }>({
    presence: "Not active",
    facing: "—",
    stability: "—",
  });

  useEffect(() => {
    if (!enabled) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        onStreamReady?.(null);
      }
      setStatusMsg("Camera off");
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastEmit = 0;
    let prevNose: { x: number; y: number } | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let landmarker: any = null;

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatusMsg("Camera API unavailable in this browser.");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: "user",
          },
          audio: recordingEnabled,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        onStreamReady?.(stream);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStatusMsg("Initializing MediaPipe vision...");

        // Load MediaPipe FaceLandmarker cleanly with graceful fallback
        try {
          const vision = await import("@mediapipe/tasks-vision");
          const filesetResolver = await vision.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
          );
          landmarker = await vision.FaceLandmarker.createFromOptions(filesetResolver, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
            },
            runningMode: "VIDEO",
            numFaces: 1,
          });
          if (!cancelled) setStatusMsg("Observable framing analysis active");
        } catch {
          if (!cancelled) {
            setStatusMsg("Camera active (MediaPipe WASM unavailable offline)");
          }
        }

        const tick = () => {
          if (cancelled) return;
          const now = Date.now();
          if (landmarker && videoRef.current && videoRef.current.readyState >= 2 && now - lastEmit > 3500) {
            lastEmit = now;
            try {
              const res = landmarker.detectForVideo(videoRef.current, performance.now());
              const landmarks = res?.faceLandmarks?.[0];
              if (!landmarks || landmarks.length === 0) {
                setLiveCue({
                  presence: "Not centered",
                  facing: "Away / absent",
                  stability: "Check framing",
                });
                onTelemetry({
                  timestampSec: elapsedRef.current,
                  signalType: "PRESENCE",
                  value: "OUT_OF_FRAME",
                  numericValue: 0,
                  note: "Face not detected in camera frame.",
                });
              } else {
                const nose = landmarks[1];
                const leftEye = landmarks[33];
                const rightEye = landmarks[263];
                const eyeMidX = (leftEye.x + rightEye.x) / 2;
                const yawOffset = Math.abs(nose.x - eyeMidX);
                const centered = nose.x > 0.2 && nose.x < 0.8 && nose.y > 0.15 && nose.y < 0.85;
                const facingCamera = yawOffset < 0.045;

                let delta = 0;
                if (prevNose) {
                  delta = Math.hypot(nose.x - prevNose.x, nose.y - prevNose.y);
                }
                prevNose = { x: nose.x, y: nose.y };
                const steady = delta < 0.08;

                setLiveCue({
                  presence: centered ? "Centered" : "Off-center",
                  facing: facingCamera ? "Camera-facing" : "Turned away",
                  stability: steady ? "Steady posture" : "Frequent movement",
                });

                onTelemetry({
                  timestampSec: elapsedRef.current,
                  signalType: facingCamera ? "CAMERA_FACING" : "POSTURE",
                  value: facingCamera ? "ALIGNED" : "LOOKING_AWAY",
                  numericValue: Number((1 - Math.min(1, yawOffset * 10)).toFixed(2)),
                  note: facingCamera
                    ? "Observable head orientation aligned toward camera."
                    : "Head orientation turned away from camera.",
                });

                if (!steady) {
                  onTelemetry({
                    timestampSec: elapsedRef.current,
                    signalType: "MOVEMENT",
                    value: "HIGH_MOVEMENT",
                    numericValue: Number(delta.toFixed(3)),
                    note: "Noticeable upper-body/head movement between frames.",
                  });
                }
              }
            } catch {
              // skip frame error
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setStatusMsg("Camera permission denied or device unavailable.");
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (landmarker?.close) {
        try {
          landmarker.close();
        } catch {
          // ignore
        }
      }
    };
  }, [enabled, recordingEnabled]);

  if (!enabled) {
    return (
      <Card className="p-3.5 flex items-center justify-between text-xs text-muted border-dashed">
        <span className="flex items-center gap-2">
          <VideoOff className="h-4 w-4" /> Camera analysis disabled (audio/text mode active)
        </span>
        <Badge>Optional</Badge>
      </Card>
    );
  }

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-950 overflow-hidden shadow-sm">
      <div className="relative aspect-[4/3] sm:aspect-video w-full max-h-[340px] bg-slate-950 flex items-center justify-center">
        <video
          ref={videoRef}
          muted
          playsInline
          className="h-full w-full object-contain -scale-x-100"
        />
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-950/85 border border-indigo-400/40 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200 backdrop-blur-xs">
            <Video className="h-3 w-3 text-indigo-400" /> {statusMsg}
          </span>
          {recordingEnabled && (
            <span className="inline-flex items-center rounded-full bg-rose-600/90 px-2 py-0.5 text-[11px] font-semibold text-white">
              REC
            </span>
          )}
        </div>
        {(liveCue.presence === "Off-center" || liveCue.presence === "Not centered") && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="h-40 w-32 rounded-full border-2 border-dashed border-amber-400/60" />
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950 px-3 py-2">
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={liveCue.presence === "Centered" ? "emerald" : "amber"}>
            Frame: {liveCue.presence}
          </Badge>
          <Badge tone="cyan">Orientation: {liveCue.facing}</Badge>
          <Badge tone="emerald">Posture: {liveCue.stability}</Badge>
        </div>
        <span className="text-[11px] text-slate-400">Uncropped preview</span>
      </div>
    </div>
  );
}

export function ConsentModal({
  open,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  onConfirm: (opts: { camera: boolean; mic: boolean; recording: boolean }) => void;
  onCancel: () => void;
}) {
  const [mic, setMic] = useState(true);
  const [camera, setCamera] = useState(false);
  const [recording, setRecording] = useState(false);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
      <Card className="w-full max-w-lg p-6 space-y-4 border-indigo-500/30">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-500/15 flex items-center justify-center text-indigo-400 shrink-0">
            <Eye className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-semibold text-base">Microphone, Camera &amp; Recording Consent</h3>
            <p className="text-xs text-muted mt-1">
              You control which sensors are active during this session. No recording occurs without explicit opt-in.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-amber-200 flex gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <p>
            <strong>Observable Signals Only:</strong> When enabled, camera analysis measures only framing presence,
            camera-facing head orientation, and posture movement. It never infers nervousness, confidence, emotions,
            or honesty.
          </p>
        </div>

        <div className="space-y-2.5 text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={mic}
              onChange={(e) => setMic(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
            <span>Enable Microphone for live voice answers &amp; speech telemetry</span>
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={camera}
              onChange={(e) => {
                setCamera(e.target.checked);
                if (!e.target.checked) setRecording(false);
              }}
              className="h-4 w-4 accent-indigo-600"
            />
            <span>Enable Webcam for observable camera-facing &amp; posture feedback</span>
          </label>
          <label className={`flex items-center gap-2.5 ${camera ? "cursor-pointer" : "opacity-50"}`}>
            <input
              type="checkbox"
              disabled={!camera}
              checked={recording}
              onChange={(e) => setRecording(e.target.checked)}
              className="h-4 w-4 accent-indigo-600"
            />
            <span>Save optional WebM video recording for synchronized Interview Replay (deletable anytime)</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onCancel}>
            Use Text-Only Mode
          </Button>
          <Button onClick={() => onConfirm({ camera, mic, recording })}>
            Confirm &amp; Enter Room
          </Button>
        </div>
      </Card>
    </div>
  );
}
