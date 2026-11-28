/**
 * Σημείο εισόδου του DataService. Ιδιοκτησία: branch `backend`.
 *
 * Όλη η εφαρμογή κάνει `import { data } from "@/features/data"`.
 *  - Με NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY στο .env.local → Supabase.
 *  - Χωρίς αυτά → mock (localStorage + BroadcastChannel), ώστε το demo να δουλεύει και χωρίς internet.
 */

import type { DataService } from "@/lib/contracts";
import { mockData } from "./mock";
import { hasSupabaseEnv, supabaseData } from "./supabase";

export const data: DataService = hasSupabaseEnv ? supabaseData : mockData;
