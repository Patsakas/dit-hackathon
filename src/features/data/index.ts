/**
 * Σημείο εισόδου του DataService. Ιδιοκτησία: branch `backend`.
 *
 * Όλη η εφαρμογή κάνει `import { data } from "@/features/data"`.
 *  - Με NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY στο .env.local → Supabase.
 *  - Χωρίς αυτά → mock (localStorage + BroadcastChannel), ώστε το demo να δουλεύει και χωρίς internet.
 */

import type { DataService } from "@/lib/contracts";
import type { AccessiblePlace } from "@/lib/types";
import { mockData, mockPlacesForPair } from "./mock";
import { hasSupabaseEnv, supabaseAuthHeaders, supabaseData, supabasePlacesForPair } from "./supabase";

export const data: DataService = hasSupabaseEnv ? supabaseData : mockData;

/**
 * P2 · «Ταιριάζει και στους δύο»: χώροι κατάλληλοι για εμένα ΚΑΙ για κάποιον με τον οποίο έχω συνομιλία,
 * χωρίς να αποκαλύπτονται οι ανάγκες του. Εκτός `DataService` μέχρι να συμφωνήσει η ομάδα να μπει στο contract.
 */
export const placesForPair: (otherUserId: string) => Promise<AccessiblePlace[]> = hasSupabaseEnv
  ? supabasePlacesForPair
  : mockPlacesForPair;

export { placeFitsNeeds, requiredFeatures, type PlaceFeature } from "./place-matching";

/**
 * Headers για fetch προς τα δικά μας API routes (π.χ. `/api/ai/*`), ώστε ο server να ξέρει ποιος ρωτάει
 * (`getRequestUserId` στο `@/features/data/server`). Στο mock: κενό (ο server δέχεται τον demo χρήστη).
 *   fetch(url, { headers: { ...(await getAuthHeaders()), "Content-Type": "application/json" }, ... })
 */
export const getAuthHeaders: () => Promise<Record<string, string>> = hasSupabaseEnv
  ? supabaseAuthHeaders
  : async () => ({});
