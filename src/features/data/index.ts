/**
 * Σημείο εισόδου του DataService. Ιδιοκτησία: branch `backend`.
 *
 * Όλη η εφαρμογή κάνει `import { data } from "@/features/data"`.
 * Το backend branch αλλάζει ΜΟΝΟ αυτό το αρχείο για να βάλει την πραγματική υλοποίηση, π.χ.:
 *
 *   export const data: DataService = hasSupabaseEnv ? supabaseData : mockData;
 *
 * (το mock μένει ως fallback, ώστε το demo να δουλεύει και χωρίς internet)
 */

import type { DataService } from "@/lib/contracts";
import { mockData } from "./mock";

export const data: DataService = mockData;
