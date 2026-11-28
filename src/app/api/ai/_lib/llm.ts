/**
 * Σύνδεση με το LLM για τα /api/ai/{suggest,simplify,describe}. Ιδιοκτησία: branch `ai-bridge`.
 *
 * Πάροχος: NVIDIA NIM (hosted, δωρεάν για prototyping, ~40 requests/λεπτό ανά key).
 * API συμβατό με OpenAI → απλό `fetch`, χωρίς νέο npm πακέτο.
 *   NVIDIA_API_KEY            (υποχρεωτικό, "nvapi-…", από build.nvidia.com)
 *   NVIDIA_NIM_TEXT_MODEL     (προαιρετικό, για suggest/simplify)
 *   NVIDIA_NIM_VISION_MODEL   (προαιρετικό, για describe)
 * Χωρίς key: `isLlmConfigured()` = false → 503 → ο client πέφτει στο mock. Τίποτα δεν «σπάει».
 *
 * ⏱️ Ώρα 0: δοκιμάστε την ποιότητα των ελληνικών. Αν δεν είναι καλή, π.χ.
 *   NVIDIA_NIM_TEXT_MODEL=mistralai/mistral-large-4-1t-a52b (μεγαλύτερο, πιο αργό).
 * ⚠️ Η NVIDIA αποσύρει μοντέλα (410 «end of life»). Τα διαθέσιμα: GET https://integrate.api.nvidia.com/v1/models
 *
 * Ιδιωτικότητα (contract Ι9): στο LLM πηγαίνει ΜΟΝΟ το κείμενο ή η εικόνα της λειτουργίας.
 * Ποτέ ονόματα, ids, accessibility profile ή τοποθεσία. Ποτέ περιεχόμενο σε logs.
 */

const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";

/** Gemma 3 12B: γρήγορο, επίσημα πολύγλωσσο (και ελληνικά), δέχεται και εικόνες. */
const DEFAULT_MODEL = "google/gemma-3-12b-it";

export const MODELS = {
  text: () => process.env.NVIDIA_NIM_TEXT_MODEL || DEFAULT_MODEL,
  vision: () => process.env.NVIDIA_NIM_VISION_MODEL || DEFAULT_MODEL,
};

export interface LlmRequest {
  model: string;
  /** Οδηγίες (σταθερές ανά λειτουργία). */
  system: string;
  /** Το περιεχόμενο του χρήστη: δεδομένα, όχι οδηγίες. */
  text: string;
  /** Εικόνα: https URL ή data URL (μόνο στο describe). */
  image?: string;
  maxTokens: number;
  temperature: number;
  /** Μετά από αυτό: `null` (ο client πάει στο fallback). */
  timeoutMs: number;
}

export function isLlmConfigured(): boolean {
  return Boolean(process.env.NVIDIA_API_KEY);
}

/** Κάποια μοντέλα (reasoning) γράφουν πρώτα <think>…</think>: δεν είναι μέρος της απάντησης. */
const stripThinking = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

/** Η απάντηση του μοντέλου ως κείμενο, ή `null` σε οποιαδήποτε αποτυχία (timeout, 401/429/5xx, κενή απάντηση). */
export async function askLlm(request: LlmRequest): Promise<string | null> {
  const key = process.env.NVIDIA_API_KEY;
  if (!key) return null;

  const userContent = request.image
    ? [
        { type: "text", text: request.text },
        { type: "image_url", image_url: { url: request.image } },
      ]
    : request.text;

  try {
    const response = await fetch(`${NIM_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        model: request.model,
        messages: [
          { role: "system", content: request.system },
          { role: "user", content: userContent },
        ],
        max_tokens: request.maxTokens,
        temperature: request.temperature,
        stream: false,
      }),
      signal: AbortSignal.timeout(request.timeoutMs),
    });
    if (!response.ok) {
      console.error(`[llm] NVIDIA NIM: HTTP ${response.status}`); // 401/403 key, 404/410 μοντέλο, 429 όριο
      return null;
    }
    const result = (await response.json()) as { choices?: { message?: { content?: unknown } }[] };
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;
    const text = stripThinking(content);
    return text || null;
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    console.error(`[llm] NVIDIA NIM: ${timedOut ? "timeout" : "σφάλμα δικτύου"}`);
    return null;
  }
}
