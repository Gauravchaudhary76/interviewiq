"use client";

import React, { useEffect, useState } from "react";
import { VOICE_CATALOG } from "@/lib/voice/voices";

/** Subscribes to the browser's available SpeechSynthesis OS voices. */
export function useBrowserVoices(): SpeechSynthesisVoice[] {
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setBrowserVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
    };
  }, []);

  return browserVoices;
}

interface VoiceModelSelectProps {
  value: string;
  onChange: (voiceId: string) => void;
  ariaLabel: string;
  className?: string;
}

/** Shared voice model selector spanning Gemini Neural TTS, OpenAI, ElevenLabs, and Browser voices. */
export function VoiceModelSelect({
  value,
  onChange,
  ariaLabel,
  className = "w-full rounded-xl border border-slate-300 dark:border-slate-700/80 bg-white dark:bg-[#090e1a] px-3 py-2 text-sm",
}: VoiceModelSelectProps) {
  const browserVoices = useBrowserVoices();

  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={className}
    >
      <optgroup label="Smart Default">
        {VOICE_CATALOG.filter((v) => v.provider === "auto").map((v) => (
          <option key={v.id} value={v.id}>
            {v.label} — {v.tone}
          </option>
        ))}
      </optgroup>
      <optgroup label="Google Gemini 2.5 Neural TTS">
        {VOICE_CATALOG.filter(
          (v) => v.provider === "gemini" || v.provider === "gemini-pro"
        ).map((v) => (
          <option key={v.id} value={v.id}>
            {v.label} ({v.tone})
          </option>
        ))}
      </optgroup>
      <optgroup label="OpenAI & ElevenLabs">
        {VOICE_CATALOG.filter(
          (v) => v.provider === "openai" || v.provider === "elevenlabs"
        ).map((v) => (
          <option key={v.id} value={v.id}>
            {v.label} ({v.tone})
          </option>
        ))}
      </optgroup>
      <optgroup label="Browser Native Voices">
        <option value="browser:default">Browser Default Voice — Zero-latency OS voice</option>
        {browserVoices.map((bv) => (
          <option key={bv.voiceURI} value={`browser:${bv.voiceURI}`}>
            {bv.name} ({bv.lang})
          </option>
        ))}
      </optgroup>
    </select>
  );
}
