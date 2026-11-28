/**
 * Σύνδεση με το LLM (Claude) για τα /api/ai/{suggest,simplify,describe}. Ιδιοκτησία: branch `ai-bridge`.
 *
 * ΚΑΤΑΣΤΑΣΗ: περιμένει τη συμφωνία της ομάδας για το `@anthropic-ai/sdk` (αλλάζει το κοινό package.json).
 * Μέχρι τότε `isLlmConfigured()` = false → τα routes απαντούν 503 → ο client πέφτει στο mock (έτοιμες
 * προτάσεις, πρωτότυπο κείμενο, alt από τον χρήστη). Τίποτα δεν «σπάει».
 *
 * Για να ενεργοποιηθεί:
 *   1. `npm install @anthropic-ai/sdk` (με συμφωνία) και `ANTHROPIC_API_KEY` στο .env.local
 *   2. Υλοποίηση των `isLlmConfigured` / `askClaude` εδώ, με το SDK. Τα routes ΔΕΝ αλλάζουν.
 *
 * Ιδιωτικότητα (contract Ι9): στο LLM πηγαίνει ΜΟΝΟ το κείμενο ή η εικόνα της λειτουργίας.
 * Ποτέ ονόματα, ids, accessibility profile ή τοποθεσία.
 */

/** Μοντέλα από το docs/tasks/ai-bridge.md. */
export const MODELS = {
  /** Έξυπνες απαντήσεις, Εύκολη Ανάγνωση: ταχύτητα. */
  text: "claude-haiku-5-5",
  /** Περιγραφή εικόνων (vision). */
  vision: "claude-sonnet-5-5",
} as const;

export type ClaudeImage = { kind: "url"; url: string } | { kind: "base64"; mediaType: string; data: string };

export interface ClaudeRequest {
  model: (typeof MODELS)[keyof typeof MODELS];
  /** Οδηγίες (σταθερές ανά λειτουργία: κατάλληλες για prompt caching). */
  system: string;
  /** Το περιεχόμενο του χρήστη: δεδομένα, όχι οδηγίες. */
  text: string;
  image?: ClaudeImage;
  maxTokens: number;
  /** Μετά από αυτό: `null` (ο client πάει στο fallback). */
  timeoutMs: number;
}

export function isLlmConfigured(): boolean {
  return false; // TODO(SDK): Boolean(process.env.ANTHROPIC_API_KEY)
}

/** Η απάντηση του μοντέλου ως κείμενο, ή `null` σε οποιαδήποτε αποτυχία (timeout, σφάλμα, άρνηση). */
export async function askClaude(request: ClaudeRequest): Promise<string | null> {
  void request; // TODO(SDK): client.messages.create(...) με timeout, έλεγχο stop_reason και μόνο τα text blocks
  return null;
}
