/**
 * MOCK BridgeService: χρησιμοποιεί ΜΟΝΟ ό,τι έχει ο browser, χωρίς API keys.
 *
 *  - speak  → window.speechSynthesis (ελληνική φωνή αν υπάρχει στο σύστημα)
 *  - listen → Web Speech API (Chrome/Edge, el-GR)
 *  - suggestReplies / simplify / describeImage → έτοιμες απαντήσεις
 *
 * Το branch `ai-bridge` το αντικαθιστά με cloud TTS/STT + LLM, αλλά το κρατάει ως fallback.
 */

import type { BridgeService, ListenCallbacks, ListenOptions } from "@/lib/contracts";
import type { VoiceOption } from "@/lib/types";
import { speechError } from "./speech-errors";

// ── Ελάχιστοι τύποι για το Web Speech API (δεν υπάρχουν σε όλα τα TS lib.dom) ──
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/** Χαρτογράφηση voiceId → ρυθμίσεις browser φωνής (pitch για να ξεχωρίζουν οι ομιλητές). */
const VOICE_PRESETS: Record<string, { label: string; gender: VoiceOption["gender"]; pitch: number }> = {
  "el-female-1": { label: "Γυναικεία φωνή 1", gender: "female", pitch: 1.2 },
  "el-female-2": { label: "Γυναικεία φωνή 2", gender: "female", pitch: 1.05 },
  "el-male-1": { label: "Ανδρική φωνή 1", gender: "male", pitch: 0.85 },
  "el-neutral-1": { label: "Ουδέτερη φωνή", gender: "neutral", pitch: 1 },
};

/** Οι έτοιμες προτάσεις (fallback όταν δεν απαντά το LLM). */
export const MOCK_REPLIES_TO_QUESTION = ["Ναι, γιατί όχι!", "Όχι σήμερα, ίσως άλλη φορά", "Πες μου περισσότερα"];
export const MOCK_REPLIES = ["Χαίρομαι πολύ!", "Κι εγώ το ίδιο", "Εσύ τι κάνεις;"];

function pickGreekVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return voices.find((v) => v.lang.toLowerCase().startsWith("el"));
}

export const mockBridge: BridgeService = {
  speak(text, options) {
    return new Promise<void>((resolve) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
        resolve();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "el-GR";
      const voice = pickGreekVoice();
      if (voice) utterance.voice = voice;
      utterance.pitch = VOICE_PRESETS[options?.voiceId ?? ""]?.pitch ?? 1;
      utterance.rate = options?.rate ?? 1;
      // Ασφάλεια: σε κάποιους browsers (π.χ. Chrome σε Linux χωρίς φωνές) το onend δεν έρχεται ποτέ.
      // Χωρίς αυτό, η ουρά εκφώνησης (και το μικρόφωνο που περιμένει να τελειώσει) θα «κολλούσαν».
      const watchdog = setTimeout(done, 3000 + (text.length * 120) / (options?.rate ?? 1));
      function done() {
        clearTimeout(watchdog);
        resolve();
      }
      utterance.onend = done;
      utterance.onerror = done; // Ποτέ δεν πετάμε: το κείμενο μένει ορατό
      window.speechSynthesis.speak(utterance);
    });
  },

  stopSpeaking() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
  },

  async listVoices() {
    return Object.entries(VOICE_PRESETS).map(([id, v]) => ({
      id,
      label: v.label,
      gender: v.gender,
      provider: "browser" as const,
    }));
  },

  isListeningSupported() {
    return getRecognitionCtor() !== null;
  },

  listen(callbacks: ListenCallbacks, options?: ListenOptions) {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      callbacks.onError?.(speechError("unsupported"));
      callbacks.onEnd?.();
      return { stop() {} };
    }
    // Το μικρόφωνο ανοίγει μόνο σε https ή localhost (όχι π.χ. http://192.168.…).
    if (!window.isSecureContext) {
      callbacks.onError?.(speechError("insecure-context"));
      callbacks.onEnd?.();
      return { stop() {} };
    }
    const recognition = new Ctor();
    recognition.lang = options?.lang ?? "el-GR";
    recognition.continuous = options?.continuous ?? false;
    recognition.interimResults = true;
    recognition.onresult = (e) => {
      let partial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result.isFinal) callbacks.onFinal(result[0].transcript.trim());
        else partial += result[0].transcript;
      }
      if (partial) callbacks.onPartial?.(partial.trim());
    };
    recognition.onerror = (e) => {
      // "aborted" = το σταματήσαμε εμείς (stop()), δεν είναι σφάλμα για τον χρήστη.
      if (e.error !== "aborted") callbacks.onError?.(speechError(e.error));
    };
    recognition.onend = () => callbacks.onEnd?.();
    recognition.start();
    return { stop: () => recognition.stop() };
  },

  async suggestReplies(history, myUserId) {
    const last = [...history].reverse().find((m) => m.senderId !== myUserId);
    if (last?.text.includes("?") || last?.text.includes(";")) return [...MOCK_REPLIES_TO_QUESTION];
    return [...MOCK_REPLIES];
  },

  async simplify(text) {
    return text; // mock: χωρίς αλλαγή
  },

  async describeImage() {
    return "Φωτογραφία (η αυτόματη περιγραφή δεν είναι ακόμα διαθέσιμη)";
  },
};
