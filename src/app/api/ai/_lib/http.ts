/**
 * Κοινά για τα /api/ai/* (server). Ιδιοκτησία: branch `ai-bridge`.
 * Κανόνες: ΠΟΤΕ περιεχόμενο μηνυμάτων σε logs. Οι απαντήσεις δεν αποθηκεύονται σε cache.
 * Ταυτότητα: κάθε POST καλεί πρώτο το `rejectAnonymous` (contract §3.5), ώστε τα keys να μη τα χρησιμοποιεί όποιος να 'ναι.
 */

import { getRequestUserId } from "@/features/data/server";

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const fail = (status: number, error: string) => json({ error }, status);

export const NOT_CONFIGURED = "Η υπηρεσία AI δεν έχει ρυθμιστεί ακόμα.";
export const UPSTREAM_FAILED = "Η υπηρεσία AI δεν απάντησε. Δοκίμασε ξανά.";
export const UNAUTHORIZED = "Χρειάζεται σύνδεση. Μπες ξανά στον λογαριασμό σου.";

/**
 * `401` αν το request δεν έχει έγκυρο session (`getRequestUserId` του backend, contract §3.5), αλλιώς `null`.
 * Στο mock (χωρίς Supabase) περνάει πάντα, για να δουλεύει το demo χωρίς backend.
 * Ένα χαλασμένο token κάνει το `getClaims` να πετάξει: κι αυτό είναι `401`, όχι `500`.
 */
export async function rejectAnonymous(request: Request): Promise<Response | null> {
  const userId = await getRequestUserId(request).catch(() => null);
  return userId ? null : fail(401, UNAUTHORIZED);
}

/** Το σώμα του request ως JSON, ή `undefined` αν δεν είναι έγκυρο. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
