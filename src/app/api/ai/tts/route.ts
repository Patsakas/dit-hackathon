/**
 * POST /api/ai/tts   { text, voiceId? } → audio/mpeg   (contract §3.5, στόχος < 1 s ως τον πρώτο ήχο)
 * GET  /api/ai/tts   → { provider: "azure" | "elevenlabs" | null }   (για το `bridge.listVoices()`)
 *
 * Ιδιοκτησία: branch `ai-bridge`. Πάροχος ανάλογα με το ποιο key υπάρχει στο .env.local:
 *   AZURE_SPEECH_KEY + AZURE_SPEECH_REGION  → Azure AI Speech (neural el-GR φωνές)
 *   ELEVENLABS_API_KEY                      → ElevenLabs (multilingual)
 * Χωρίς κανένα: 503, και ο client πέφτει αμέσως στη φωνή του browser.
 *
 * Κανόνες: τα keys μένουν ΜΟΝΟ εδώ (server). Δεν γράφουμε ποτέ το κείμενο σε logs.
 * Ταυτότητα: το POST θέλει session (`rejectAnonymous`, contract §3.5). Το GET λέει μόνο τον πάροχο, χωρίς κόστος.
 */

import { connection } from "next/server";
import { rejectAnonymous } from "../_lib/http";

const MAX_TEXT_LENGTH = 1000;
const UPSTREAM_TIMEOUT_MS = 8000;
const DEFAULT_VOICE = "el-neutral-1";

type Provider = "azure" | "elevenlabs";

function activeProvider(): Provider | null {
  if (process.env.AZURE_SPEECH_KEY && process.env.AZURE_SPEECH_REGION) return "azure";
  if (process.env.ELEVENLABS_API_KEY) return "elevenlabs";
  return null;
}

/**
 * Azure έχει δύο ελληνικές neural φωνές (Αθηνά, Νέστορας). Τις ξεχωρίζουμε με prosody.
 * ⏱️ Ώρα 0: ακούστε τες και διορθώστε pitch/rate ώστε οι 4 φωνές να ξεχωρίζουν καθαρά.
 */
const AZURE_VOICES: Record<string, { name: string; pitch: string; rate: string }> = {
  "el-female-1": { name: "el-GR-AthinaNeural", pitch: "+0%", rate: "+0%" },
  "el-female-2": { name: "el-GR-AthinaNeural", pitch: "-10%", rate: "-5%" },
  "el-male-1": { name: "el-GR-NestorasNeural", pitch: "+0%", rate: "+0%" },
  "el-neutral-1": { name: "el-GR-NestorasNeural", pitch: "+8%", rate: "+0%" },
};

/**
 * Premade φωνές του ElevenLabs. Επιβεβαιωμένες στις 28/11/2026 από το GET /v1/voices ενός δωρεάν
 * λογαριασμού: μιλούν ελληνικά με το eleven_flash_v2_5 (+ language_code "el"), πρώτος ήχος ~0,4 s.
 * Άλλες επιλογές: Sarah EXAVITQu4vr4xnSDxMaL, Alice Xb7hH8MSUJpSbSDYk0k2 (γυναικείες) ·
 * Liam TX3LPaxmHKxFdv7VOQHJ, Adam pNInz6obpgDQGcFmaJgB (ανδρικές).
 */
const ELEVENLABS_VOICES: Record<string, string> = {
  "el-female-1": "cgSgspJ2msm6clMCkdW9", // Jessica: νεανική, φωτεινή
  "el-female-2": "XrExE9yKIg1WjnnlVkGX", // Matilda: ήρεμη, επαγγελματική
  "el-male-1": "bIHbv24MWmeRgasZH58o", // Will: νεανική, χαλαρή
  "el-neutral-1": "SAz9YHcvj6GT2YYXdXww", // River: ουδέτερη
};

const escapeXml = (text: string) =>
  text.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

function synthesizeAzure(text: string, voiceId: string): Promise<Response> {
  const voice = AZURE_VOICES[voiceId] ?? AZURE_VOICES[DEFAULT_VOICE];
  const ssml =
    `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="el-GR">` +
    `<voice name="${voice.name}"><prosody pitch="${voice.pitch}" rate="${voice.rate}">${escapeXml(text)}</prosody></voice>` +
    `</speak>`;
  return fetch(`https://${process.env.AZURE_SPEECH_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY!,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "unify-tts",
    },
    body: ssml,
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
}

function synthesizeElevenLabs(text: string, voiceId: string): Promise<Response> {
  const voice = ELEVENLABS_VOICES[voiceId] ?? ELEVENLABS_VOICES[DEFAULT_VOICE];
  return fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=mp3_44100_64`, {
    method: "POST",
    headers: {
      "xi-api-key": process.env.ELEVENLABS_API_KEY!,
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
    },
    // Flash v2.5: η χαμηλότερη καθυστέρηση. Αν τα ελληνικά δεν ακούγονται καλά: ELEVENLABS_MODEL_ID=eleven_multilingual_v2
    body: JSON.stringify({
      text,
      model_id: process.env.ELEVENLABS_MODEL_ID || "eleven_flash_v2_5",
      language_code: "el",
    }),
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
}

export async function GET() {
  await connection(); // τα env διαβάζονται σε κάθε request, όχι μόνο στο build
  return Response.json({ provider: activeProvider() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const denied = await rejectAnonymous(request);
  if (denied) return denied;
  const provider = activeProvider();
  if (!provider) {
    return Response.json({ error: "Δεν έχει ρυθμιστεί cloud φωνή." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Μη έγκυρο JSON." }, { status: 400 });
  }
  const { text, voiceId } = (body ?? {}) as { text?: unknown; voiceId?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT_LENGTH) {
    return Response.json({ error: `Το κείμενο πρέπει να έχει 1–${MAX_TEXT_LENGTH} χαρακτήρες.` }, { status: 400 });
  }
  const voice = typeof voiceId === "string" ? voiceId : DEFAULT_VOICE;

  try {
    const upstream =
      provider === "azure" ? await synthesizeAzure(text.trim(), voice) : await synthesizeElevenLabs(text.trim(), voice);
    if (!upstream.ok || !upstream.body) {
      console.error(`[tts] ${provider}: HTTP ${upstream.status}`); // ποτέ το κείμενο
      return Response.json({ error: "Η cloud φωνή δεν απάντησε." }, { status: 502 });
    }
    // Streaming: ο browser ξεκινά να κατεβάζει μόλις έρθουν τα πρώτα bytes.
    return new Response(upstream.body, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" },
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    console.error(`[tts] ${provider}: ${timedOut ? "timeout" : "σφάλμα δικτύου"}`);
    return Response.json({ error: "Η cloud φωνή δεν απάντησε." }, { status: timedOut ? 504 : 502 });
  }
}
