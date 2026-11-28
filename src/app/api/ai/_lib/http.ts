/**
 * Κοινά για τα /api/ai/* (server). Ιδιοκτησία: branch `ai-bridge`.
 * Κανόνες: ΠΟΤΕ περιεχόμενο μηνυμάτων σε logs. Οι απαντήσεις δεν αποθηκεύονται σε cache.
 * TODO (P1, όταν μπει το Supabase): `getRequestUserId(request)` από το backend → 401 αν `null` (contract §3.5).
 */

export const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export const fail = (status: number, error: string) => json({ error }, status);

export const NOT_CONFIGURED = "Η υπηρεσία AI δεν έχει ρυθμιστεί ακόμα.";
export const UPSTREAM_FAILED = "Η υπηρεσία AI δεν απάντησε. Δοκίμασε ξανά.";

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
