"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type InterviewPersonalityType = "FRIENDLY" | "PROFESSIONAL" | "STRICT";

export const INTERVIEWER_IDENTITIES: Record<
  InterviewPersonalityType,
  { name: string; role: string; initials: string }
> = {
  FRIENDLY: { name: "Aarav Mehta", role: "Senior Software Engineer & Mentor", initials: "AM" },
  PROFESSIONAL: { name: "Elena Vance", role: "Engineering Hiring Manager", initials: "EV" },
  STRICT: { name: "Vikram Khanna", role: "Principal Staff Engineer", initials: "VK" },
};

interface UseVoiceInterviewOptions {
  micEnabled: boolean;
  micMuted: boolean;
  isPaused?: boolean;
  speakerMuted: boolean;
  speakerVolume: number;
  selectedVoice: string;
  onFinalSpeech: (segment: string) => void;
}

/**
 * Manages bidirectional live interview audio:
 * - Server TTS playback via /api/voice/tts (Gemini 2.5 Neural TTS, OpenAI, ElevenLabs)
 *   with automatic browser SpeechSynthesis fallback & barge-in interruption.
 * - Live microphone capture via Web Audio RMS VAD meter + Web Speech API STT.
 */
export function useVoiceInterview({
  micEnabled,
  micMuted,
  isPaused = false,
  speakerMuted,
  speakerVolume,
  selectedVoice,
  onFinalSpeech,
}: UseVoiceInterviewOptions) {
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [voiceDiag, setVoiceDiag] = useState("Voice ready");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);
  const isAiSpeakingRef = useRef(false);
  isAiSpeakingRef.current = isAiSpeaking;

  const onFinalSpeechRef = useRef(onFinalSpeech);
  onFinalSpeechRef.current = onFinalSpeech;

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

  const speakAiText = useCallback(
    async (
      text: string,
      personality: InterviewPersonalityType,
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

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Microphone RMS level + Web Speech Recognition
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
      setInterimText("");
      setVoiceLevel(0);
      setVoiceDiag(micMuted ? "Microphone muted" : isPaused ? "Paused" : "Voice ready (click Mic to speak)");
      return;
    }

    let stopped = false;
    let audioCtx: AudioContext | null = null;
    let micStream: MediaStream | null = null;
    let raf = 0;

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
          setVoiceDiag("Microphone permission denied — type response or grant mic access.");
        });
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      setVoiceDiag("Browser SpeechRecognition unavailable — type response below.");
    } else {
      const rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      recognitionRef.current = rec;

      rec.onstart = () => {
        setIsListening(true);
        setVoiceDiag("Listening — speak naturally (live STT active)");
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let finalSeg = "";
        let interimSeg = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript ?? "";
          if (event.results[i].isFinal) {
            finalSeg += piece + " ";
          } else {
            interimSeg += piece;
          }
        }

        // Barge-in when candidate clearly begins speaking
        if (
          isAiSpeakingRef.current &&
          (finalSeg.trim().length > 0 || interimSeg.trim().length >= 4)
        ) {
          interruptAiSpeech();
        }

        setInterimText(interimSeg.trim());
        if (finalSeg.trim()) {
          onFinalSpeechRef.current(finalSeg.trim());
          setInterimText("");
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
  }, [interruptAiSpeech, micEnabled, micMuted, isPaused]);

  return {
    isAiSpeaking,
    isListening,
    interimText,
    voiceLevel,
    voiceDiag,
    speakAiText,
    interruptAiSpeech,
  };
}
