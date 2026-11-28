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
 * Τι δοκιμάστηκε (28/11/2026, δωρεάν key, ίδια ελληνικά prompts με παραδείγματα):
 *   - nemotron-3.5-super-vl-120b: προτάσεις 0,8–1,4 s, απλοποίηση ~1,6 s, σωστά ελληνικά κατά κανόνα,
 *     κρατά όλες τις πληροφορίες, δέχεται και εικόνες                         → ΠΡΟΕΠΙΛΟΓΗ για όλα
 *   - nemotron-3.5-lightning-30b: ~0,7 s αλλά συχνά ακατανόητα ελληνικά
 *   - nemotron-3-ultra-550b: 1,5–3,6 s, όχι καλύτερο · mistral-large-4: δεν κλείνει η «σκέψη» (timeout)
 *   - gemma-3-12b-it: «Not found for account» · minimax-m3.1-flash: 12–24 s · glm-5.3-flash, kimi-k3.1-pro: timeout
 * ⚠️ Η NVIDIA αποσύρει μοντέλα (410 «end of life»). Τα διαθέσιμα: GET https://integrate.api.nvidia.com/v1/models
 *
 * Ιδιωτικότητα (contract Ι9): στο LLM πηγαίνει ΜΟΝΟ το κείμενο ή η εικόνα της λειτουργίας.
 * Ποτέ ονόματα, ids, accessibility profile ή τοποθεσία. Ποτέ περιεχόμενο σε logs.
 */

const NIM_BASE_URL = "https://integrate.api.nvidia.com/v1";
const DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";

export const MODELS = {
  text: () => process.env.NVIDIA_NIM_TEXT_MODEL || DEFAULT_MODEL,
  vision: () => process.env.NVIDIA_NIM_VISION_MODEL || DEFAULT_MODEL,
};

/**
 * Ελληνική λέξη ανακατεμένη με λατινικούς χαρακτήρες (π.χ. «γUST», «τáveis»): σημάδι χαλασμένης εξόδου.
 * Τέτοια έξοδος απορρίπτεται και ο client πάει στο fallback, αντί να δείξει «σκουπίδια» στον χρήστη.
 */
export function looksBroken(text: string): boolean {
  return /[Ͱ-Ͽἀ-῿][A-Za-zÀ-ɏ]|[A-Za-zÀ-ɏ][Ͱ-Ͽἀ-῿]/.test(text);
}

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
  /** JSON Schema: εγγυημένα έγκυρο JSON στην έξοδο (structured output). */
  jsonSchema?: { name: string; schema: Record<string, unknown> };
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
        // Χωρίς «σκέψη»: απαντά αμέσως (τα Nemotron αλλιώς γράφουν πρώτα reasoning και αργούν).
        chat_template_kwargs: { enable_thinking: false },
        ...(request.jsonSchema && { response_format: { type: "json_schema", json_schema: request.jsonSchema } }),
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
