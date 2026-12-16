"use client";

import { useSyncExternalStore } from "react";

/** The parts of the Web Speech API this app uses. */
type Result = { transcript: string };
type ResultEvent = { resultIndex: number; results: ArrayLike<ArrayLike<Result> & { isFinal: boolean }> };
type ErrorEvent = { error: string };

export type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: ResultEvent) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type RecognitionClass = new () => Recognition;

function recognitionClass(): RecognitionClass | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const noop = () => () => undefined;

/** Whether this browser can turn speech into text. False during the server render. */
export function useSpeechSupported(): boolean {
  return useSyncExternalStore(noop, () => recognitionClass() !== null, () => false);
}

/**
 * Listens once and reports the words heard so far. Returns a stop function,
 * or null when the browser can't listen.
 */
export function listen(handlers: {
  onText: (text: string) => void;
  onEnd: () => void;
  onError: (reason: "denied" | "no-speech" | "failed") => void;
}): (() => void) | null {
  const Class = recognitionClass();
  if (!Class) return null;
  const rec = new Class();
  rec.lang = navigator.language || "en-GB";
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (event) => {
    let text = "";
    for (let i = 0; i < event.results.length; i++) text += event.results[i][0]?.transcript ?? "";
    handlers.onText(text.trim());
  };
  rec.onerror = (event) => {
    if (event.error === "aborted") return;
    handlers.onError(
      event.error === "not-allowed" || event.error === "service-not-allowed"
        ? "denied"
        : event.error === "no-speech"
          ? "no-speech"
          : "failed",
    );
  };
  rec.onend = () => handlers.onEnd();
  try {
    rec.start();
  } catch {
    return null;
  }
  return () => rec.stop();
}
