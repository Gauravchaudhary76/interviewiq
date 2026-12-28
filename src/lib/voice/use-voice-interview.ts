"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { pickBestBrowserVoice } from "./voices";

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
 * Manages ultra-low-latency bidirectional interview audio:
 * - Instant sentence-by-sentence SpeechSynthesis streaming during LLM deltas when in Auto/Browser mode
 * - Low-latency OpenAI/ElevenLabs or high-fidelity Gemini 2.5 Studio TTS via /api/voice/tts
 * - Live microphone capture via Web Audio RMS VAD meter + Web Speech API STT with barge-in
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

  // Streaming turn voice state to overlap LLM token generation with speech output
  const speechGenRef = useRef(0);
  const streamPendingTextRef = useRef("");
  const streamSpokenCharsRef = useRef(0);
  const turnFinalizedSpeechRef = useRef(false);

  // Track whether Auto mode has fast server TTS (OpenAI / ElevenLabs) without wasting a 501 roundtrip
  const fastServerTtsRef = useRef(false);

  useEffect(() => {
    fetch("/api/config/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const avail = data?.voice?.availableVoiceProviders;
        fastServerTtsRef.current = Boolean(avail?.openai || avail?.elevenlabs);
      })
      .catch(() => undefined);
  }, []);

  const shouldUseInstantLocalStream = useCallback(
    (voiceId: string) => {
      if (voiceId.startsWith("browser:")) return true;
      if (voiceId === "auto" && !fastServerTtsRef.current) return true;
      return false;
    },
    []
  );

  const enqueueBrowserSentence = useCallback(
    (
      sentence: string,
      personality: InterviewPersonalityType,
      voiceId: string,
      gen: number
    ) => {
      const clean = sentence.trim();
      if (!clean || speakerMuted || speechGenRef.current !== gen) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

      const utter = new SpeechSynthesisUtterance(clean);
      utter.volume = speakerVolume;
      utter.rate = personality === "STRICT" ? 1.07 : personality === "FRIENDLY" ? 1.0 : 1.02;
      utter.pitch = personality === "FRIENDLY" ? 1.04 : personality === "STRICT" ? 0.94 : 1.0;

      const allVoices = window.speechSynthesis.getVoices();
      if (voiceId.startsWith("browser:") && voiceId !== "browser:default") {
        const targetUri = voiceId.slice("browser:".length);
        const match = allVoices.find((v) => v.voiceURI === targetUri || v.name === targetUri);
        if (match) utter.voice = match;
      } else {
        const best = pickBestBrowserVoice(personality, allVoices);
        if (best) utter.voice = best;
      }

      setIsAiSpeaking(true);
      utter.onend = () => {
        if (
          speechGenRef.current === gen &&
          typeof window !== "undefined" &&
          !window.speechSynthesis.speaking &&
          !window.speechSynthesis.pending
        ) {
          setIsAiSpeaking(false);
        }
      };
      utter.onerror = () => {
        if (speechGenRef.current === gen && !window.speechSynthesis.speaking) {
          setIsAiSpeaking(false);
        }
      };
      window.speechSynthesis.speak(utter);
    },
    [speakerMuted, speakerVolume]
  );

  const interruptAiSpeech = useCallback(() => {
    speechGenRef.current += 1;
    streamPendingTextRef.current = "";
    streamSpokenCharsRef.current = 0;
    turnFinalizedSpeechRef.current = true;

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
      const gen = speechGenRef.current;
      const activeVoiceId = overrideVoiceId ?? selectedVoice;

      if (!shouldUseInstantLocalStream(activeVoiceId)) {
        setIsAiSpeaking(true);
        try {
          const ttsRes = await fetch("/api/voice/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, personality, voiceId: activeVoiceId }),
          });
          if (speechGenRef.current !== gen) return;
          if (ttsRes.ok) {
            const blob = await ttsRes.blob();
            if (speechGenRef.current !== gen) return;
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
          // Fall through cleanly to instant browser SpeechSynthesis
        }
      }

      if (speechGenRef.current !== gen) return;
      enqueueBrowserSentence(text, personality, activeVoiceId, gen);
    },
    [
      enqueueBrowserSentence,
      interruptAiSpeech,
      selectedVoice,
      shouldUseInstantLocalStream,
      speakerMuted,
      speakerVolume,
    ]
  );

  /** Resets incremental sentence buffer right before an SSE turn starts streaming. */
  const beginStreamingSpeech = useCallback(() => {
    interruptAiSpeech();
    streamPendingTextRef.current = "";
    streamSpokenCharsRef.current = 0;
    turnFinalizedSpeechRef.current = false;
  }, [interruptAiSpeech]);

  /** Feeds streamed LLM delta text so completed sentences begin speaking immediately (<1s). */
  const pushStreamingDelta = useCallback(
    (delta: string, personality: InterviewPersonalityType) => {
      if (speakerMuted || !delta) return;
      if (!shouldUseInstantLocalStream(selectedVoice)) return;

      streamPendingTextRef.current += delta;
      const gen = speechGenRef.current;

      // Flush each complete sentence (>= 20 chars) into the browser TTS queue immediately
      const regex = /[.!?](?:\s|$)/g;
      let match: RegExpExecArray | null;
      let lastFlushedEnd = 0;
      const text = streamPendingTextRef.current;

      while ((match = regex.exec(text)) !== null) {
        const endIdx = match.index + match[0].length;
        const segment = text.slice(lastFlushedEnd, endIdx).trim();
        if (segment.length >= 20) {
          enqueueBrowserSentence(segment, personality, selectedVoice, gen);
          streamSpokenCharsRef.current += endIdx - lastFlushedEnd;
          lastFlushedEnd = endIdx;
        }
      }

      if (lastFlushedEnd > 0) {
        streamPendingTextRef.current = text.slice(lastFlushedEnd);
      }
    },
    [enqueueBrowserSentence, selectedVoice, shouldUseInstantLocalStream, speakerMuted]
  );

  /** Speaks either the remaining unsent tail (instant stream) or triggers server TTS once text is ready. */
  const finishStreamingSpeech = useCallback(
    (fullText: string, personality: InterviewPersonalityType) => {
      if (turnFinalizedSpeechRef.current || speakerMuted || !fullText.trim()) return;
      turnFinalizedSpeechRef.current = true;

      if (shouldUseInstantLocalStream(selectedVoice)) {
        const gen = speechGenRef.current;
        const remainder =
          streamPendingTextRef.current.trim() ||
          fullText.slice(streamSpokenCharsRef.current).trim();
        streamPendingTextRef.current = "";
        if (remainder) {
          enqueueBrowserSentence(remainder, personality, selectedVoice, gen);
        }
      } else {
        void speakAiText(fullText, personality);
      }
    },
    [enqueueBrowserSentence, selectedVoice, shouldUseInstantLocalStream, speakerMuted, speakAiText]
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
        .getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        })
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
          (finalSeg.trim().length > 0 || interimSeg.trim().length >= 5)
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
    beginStreamingSpeech,
    pushStreamingDelta,
    finishStreamingSpeech,
  };
}
