/**
 * Πραγματικό BridgeService. Ιδιοκτησία: branch `ai-bridge`.
 *
 *  - speak          → POST /api/ai/tts (cloud φωνή), σε ουρά χωρίς επικάλυψη
 *  - listen         → Web Speech API του browser (από το mock) + MediaRecorder όταν `recordAudio: true`
 *  - suggestReplies → POST /api/ai/suggest
 *  - simplify       → POST /api/ai/simplify (cache ανά κείμενο)
 *  - describeImage  → POST /api/ai/describe
 *
 * Κανόνας: ΚΑΘΕ κλήση έχει timeout και fallback στο `mockBridge` (browser speech, έτοιμες απαντήσεις).
 * Το demo δεν «σπάει» ποτέ: χωρίς keys ή internet δουλεύει ό,τι έχει ο browser.
 * Βλ. docs/communication-contract.md §3.5 (format των routes) και §7 (τι γίνεται όταν κάτι αποτυγχάνει).
 *
 * Ιδιωτικότητα: στα routes στέλνουμε ΜΟΝΟ κείμενο (ποτέ ονόματα, ids ή accessibility profile).
 * Ταυτότητα: κάθε POST στέλνει το session με `getAuthHeaders()` (contract §3.5). Χωρίς session → 401 → fallback.
 */

import { getAuthHeaders } from "@/features/data";
import type { BridgeService, ListenCallbacks, ListenOptions, SpeakOptions } from "@/lib/contracts";
import { MOCK_REPLIES, MOCK_REPLIES_TO_QUESTION, mockBridge } from "./mock";
import { glossToSentence } from "./sign/engine";

type Endpoint = "tts" | "suggest" | "simplify" | "describe" | "sign";

/** Χρόνοι-στόχοι (contract Ι10) + λίγο περιθώριο. Μετά πέφτουμε στο fallback. */
const TIMEOUT_MS: Record<Endpoint, number> = {
  tts: 4000,
  suggest: 2000,
  simplify: 5000,
  describe: 10000,
  sign: 4000,
};

/**
 * Αν ένα route απαντήσει «δεν υπάρχει / δεν έχει ρυθμιστεί» (404, 501, 503), δεν το ξαναρωτάμε
 * για λίγο, ώστε να μη χάνουμε χρόνο σε κάθε μήνυμα. Τα υπόλοιπα σφάλματα ξαναδοκιμάζονται κανονικά.
 */
const UNAVAILABLE_RETRY_MS = 60_000;
const unavailableUntil: Partial<Record<Endpoint, number>> = {};

const isAvailable = (endpoint: Endpoint) => (unavailableUntil[endpoint] ?? 0) <= Date.now();
const markUnavailable = (endpoint: Endpoint) => {
  unavailableUntil[endpoint] = Date.now() + UNAVAILABLE_RETRY_MS;
};

/**
 * POST σε `/api/ai/<endpoint>`. Επιστρέφει `null` σε ΟΠΟΙΑΔΗΠΟΤΕ αποτυχία (timeout, δίκτυο, status, parsing),
 * ώστε ο καλών να πάει στο fallback. Το timeout καλύπτει και την ανάγνωση του σώματος.
 */
async function callApi<T>(
  endpoint: Endpoint,
  body: unknown,
  read: (response: Response) => Promise<T>,
  signal?: AbortSignal,
): Promise<T | null> {
  if (typeof window === "undefined" || !isAvailable(endpoint) || signal?.aborted) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS[endpoint]);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort);
  try {
    const auth = await getAuthHeaders().catch(() => ({}));
    if (controller.signal.aborted) return null;
    const response = await fetch(`/api/ai/${endpoint}`, {
      method: "POST",
      headers: { ...auth, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      if (response.status === 404 || response.status === 501 || response.status === 503) markUnavailable(endpoint);
      return null;
    }
    return await read(response);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

// ─────────────────────────────────────────────────────────────
// Κείμενο → Ομιλία: ουρά χωρίς επικάλυψη, «Σταμάτα» που ακυρώνει και ό,τι περιμένει.
// ─────────────────────────────────────────────────────────────

let queue: Promise<void> = Promise.resolve();
/** Αυξάνεται σε κάθε `stopSpeaking()`: ό,τι μπήκε στην ουρά πριν από αυτό δεν παίζει. */
let generation = 0;
let currentAudio: HTMLAudioElement | null = null;
let currentRequest: AbortController | null = null;

/** Μικρή cache ήχου (ίδιο κείμενο + φωνή), για όταν ο χρήστης ζητά να το ξανακούσει. */
const AUDIO_CACHE_LIMIT = 30;
const audioCache = new Map<string, Blob>();

function cacheAudio(key: string, blob: Blob) {
  audioCache.delete(key);
  audioCache.set(key, blob);
  if (audioCache.size > AUDIO_CACHE_LIMIT) {
    const oldest = audioCache.keys().next().value;
    if (oldest !== undefined) audioCache.delete(oldest);
  }
}

/** Παίζει τον ήχο ως το τέλος. `false` αν δεν έπαιξε (π.χ. μπλόκαρε το autoplay), για να πάμε στο fallback. */
function playBlob(blob: Blob, rate = 1): Promise<boolean> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.playbackRate = rate;
    currentAudio = audio;
    let settled = false;
    const finish = (played: boolean) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      if (currentAudio === audio) currentAudio = null;
      resolve(played);
    };
    audio.onended = () => finish(true);
    // Παύση = «Σταμάτα» από τον χρήστη: τελείωσε, δεν είναι αποτυχία.
    audio.onpause = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(false));
  });
}

const audioKey = (text: string, voiceId?: string) => `${voiceId ?? ""}\u0000${text}`;

/**
 * Φράσεις που είναι πολύ πιθανό να εκφωνηθούν: το σενάριο του demo (README §6) και οι έτοιμες προτάσεις.
 * Ο ήχος τους ετοιμάζεται από πριν, ώστε να παίζουν αμέσως (και στη σκηνή).
 */
const LIKELY_PHRASES = [
  "Γεια σου Δημήτρη! Χαίρομαι που γνωριζόμαστε",
  ...MOCK_REPLIES_TO_QUESTION,
  ...MOCK_REPLIES,
];

/**
 * Ετοιμάζει (χωρίς να παίξει) τον cloud ήχο των πιθανών φράσεων με τη φωνή ενός αποστολέα.
 * Δεν κάνει τίποτα αν δεν υπάρχει cloud φωνή. Δεν ανήκει στο BridgeService: είναι βελτιστοποίηση του ai-bridge.
 */
export async function prewarmSpeech(voiceId?: string): Promise<void> {
  for (const text of LIKELY_PHRASES) {
    const key = audioKey(text, voiceId);
    if (audioCache.has(key)) continue;
    const blob = await callApi("tts", { text, voiceId }, (r) => r.blob());
    if (!blob || blob.size === 0) return; // καμία cloud φωνή (ή σφάλμα): σταματάμε, θα παίξει ο browser
    cacheAudio(key, blob);
  }
}

async function speakNow(text: string, options: SpeakOptions | undefined, myGeneration: number) {
  if (myGeneration !== generation) return;

  const key = audioKey(text, options?.voiceId);
  let blob = audioCache.get(key) ?? null;
  if (!blob) {
    const request = new AbortController();
    currentRequest = request;
    blob = await callApi("tts", { text, voiceId: options?.voiceId }, (r) => r.blob(), request.signal);
    if (currentRequest === request) currentRequest = null;
    if (blob && blob.size > 0) cacheAudio(key, blob);
  }
  if (myGeneration !== generation) return;

  if (blob && blob.size > 0 && (await playBlob(blob, options?.rate))) return;
  if (myGeneration !== generation) return;

  // Fallback: η φωνή του browser. Αν ούτε αυτή παίξει, σιωπή: το κείμενο είναι ήδη στην οθόνη.
  await mockBridge.speak(text, options);
}

// ─────────────────────────────────────────────────────────────
// Ομιλία → Κείμενο, με προαιρετική ηχογράφηση (φωνητικά μηνύματα, contract §3.3)
// ─────────────────────────────────────────────────────────────

function canRecord(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices?.getUserMedia)
  );
}

/**
 * Αναγνώριση + MediaRecorder παράλληλα. Το `onAudio` καλείται ΜΙΑ φορά, πριν από το `onEnd`.
 * Αν η ηχογράφηση αποτύχει (άδεια, browser), το `onAudio` δεν καλείται: το μήνυμα στέλνεται μόνο με κείμενο.
 */
function listenAndRecord(callbacks: ListenCallbacks, options: ListenOptions) {
  let recognitionEnded = false;
  let finished = false;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  const chunks: Blob[] = [];

  const releaseMic = () => stream?.getTracks().forEach((track) => track.stop());

  const finish = () => {
    if (finished) return;
    finished = true;
    releaseMic();
    if (chunks.length > 0) {
      callbacks.onAudio?.(new Blob(chunks, { type: recorder?.mimeType || "audio/webm" }));
    }
    callbacks.onEnd?.();
  };

  const handle = mockBridge.listen(
    {
      ...callbacks,
      onEnd: () => {
        recognitionEnded = true;
        if (recorder && recorder.state !== "inactive") recorder.stop(); // → onstop → finish
        else finish();
      },
    },
    options,
  );

  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((mic) => {
      if (recognitionEnded || finished) {
        mic.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = mic;
      recorder = new MediaRecorder(mic);
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = finish;
      recorder.start();
    })
    .catch(() => {
      /* Χωρίς ηχογράφηση: το κείμενο αρκεί (contract §3.3). */
    });

  return handle;
}

// ─────────────────────────────────────────────────────────────
// Η υλοποίηση
// ─────────────────────────────────────────────────────────────

/** Ποιος cloud πάροχος φωνής είναι ρυθμισμένος στον server (`null` = κανένας, παίζει ο browser). */
async function cloudTtsProvider(): Promise<string | null> {
  if (typeof window === "undefined" || !isAvailable("tts")) return null;
  try {
    const response = await fetch("/api/ai/tts", { signal: AbortSignal.timeout(1500) });
    if (!response.ok) return null;
    const { provider } = (await response.json()) as { provider?: string | null };
    if (!provider) markUnavailable("tts"); // γλιτώνουμε το POST σε κάθε εκφώνηση
    return provider ?? null;
  } catch {
    return null;
  }
}

const simplifyCache = new Map<string, Promise<string>>();

export const cloudBridge: BridgeService = {
  speak(text, options) {
    if (!text.trim()) return Promise.resolve();
    const myGeneration = generation;
    const next = queue.then(() => speakNow(text, options, myGeneration));
    queue = next.catch(() => {});
    return queue; // ποτέ δεν πετάει (contract: το κείμενο μένει ορατό)
  },

  stopSpeaking() {
    generation++;
    currentRequest?.abort();
    currentRequest = null;
    currentAudio?.pause();
    mockBridge.stopSpeaking();
  },

  async listVoices() {
    const [voices, provider] = await Promise.all([mockBridge.listVoices(), cloudTtsProvider()]);
    return voices.map((voice) => ({ ...voice, provider: provider ? ("cloud" as const) : ("browser" as const) }));
  },

  isListeningSupported() {
    return mockBridge.isListeningSupported();
  },

  listen(callbacks, options) {
    // Ηχογράφηση ΜΟΝΟ όταν τη ζητά ο καλών (φωνητικό μήνυμα, και με `continuous`). Το live δεν τη ζητά.
    if (options?.recordAudio && canRecord() && mockBridge.isListeningSupported()) {
      return listenAndRecord(callbacks, options);
    }
    return mockBridge.listen(callbacks, options);
  },

  async suggestReplies(history, myUserId) {
    // Μόνο «εγώ/άλλος» + κείμενο (contract §3.5). Ποτέ ονόματα ή ids.
    const payload = history
      .filter((m) => m.text.trim())
      .slice(-10)
      .map((m) => ({ fromMe: m.senderId === myUserId, text: m.text }));
    if (payload.length > 0) {
      const result = await callApi("suggest", { history: payload }, (r) => r.json() as Promise<{ replies?: unknown }>);
      const replies = Array.isArray(result?.replies)
        ? result.replies.filter((r): r is string => typeof r === "string" && r.trim() !== "")
        : [];
      if (replies.length >= 3) return replies.slice(0, 3);
    }
    return mockBridge.suggestReplies(history, myUserId);
  },

  simplify(text) {
    const cached = simplifyCache.get(text);
    if (cached) return cached;
    const pending = callApi("simplify", { text }, (r) => r.json() as Promise<{ text?: unknown }>).then((result) =>
      typeof result?.text === "string" && result.text.trim() ? result.text : text,
    );
    simplifyCache.set(text, pending);
    // Αποτυχία → το πρωτότυπο, αλλά να ξαναδοκιμαστεί την επόμενη φορά.
    pending.then((simplified) => {
      if (simplified === text) simplifyCache.delete(text);
    });
    return pending;
  },

  async describeImage(imageUrl) {
    // TODO(contract): optional `purpose: "avatar" | "chat"` στο BridgeService (θέλει συμφωνία, αλλάζει το contracts.ts).
    const result = await callApi("describe", { image: imageUrl, purpose: "chat" }, (r) =>
      r.json() as Promise<{ alt?: unknown }>,
    );
    if (typeof result?.alt === "string" && result.alt.trim()) return result.alt;
    return mockBridge.describeImage(imageUrl);
  },
};

/**
 * Νοήματα → πρόταση (contract §3.7): POST /api/ai/sign. Αποτυχία → απλή σύνδεση των λέξεων.
 * Ο χρήστης πάντα την επιβεβαιώνει ή τη διορθώνει πριν σταλεί. `fromAi` για την ετικέτα «Πρόταση AI».
 */
export async function signToSentence(gloss: string[], previous?: string): Promise<{ text: string; fromAi: boolean }> {
  const text = await callApi("sign", { gloss: gloss.slice(-12), previous }, async (r) => {
    const body = (await r.json()) as { text?: unknown };
    return typeof body.text === "string" && body.text.trim() ? body.text.trim() : null;
  });
  return text ? { text, fromAi: true } : { text: glossToSentence(gloss), fromAi: false };
}
