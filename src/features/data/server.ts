/**
 * Ταυτότητα στον SERVER, για τα API routes (docs/communication-contract.md §3.5). Ιδιοκτησία: branch `backend`.
 *
 *   // src/app/api/ai/<route>/route.ts
 *   import { getRequestUserId } from "@/features/data/server";
 *   export async function POST(request: Request) {
 *     if (!(await getRequestUserId(request))) return new Response("Unauthorized", { status: 401 });
 *     ...
 *   }
 *
 * Στον client, το fetch στέλνει το token με `getAuthHeaders()` από το `@/features/data`:
 *   fetch("/api/ai/tts", { method: "POST", headers: { ...(await getAuthHeaders()), "Content-Type": "application/json" }, body })
 *
 * Το session είναι στο sessionStorage (ένας χρήστης ανά καρτέλα), όχι σε cookies: γι' αυτό header, όχι cookie.
 * ΜΟΝΟ για server code (route handlers). Μην το κάνεις import από Client Components.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { DEMO_USERS } from "@/lib/demo-data";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

let client: SupabaseClient | null = null;

function sb(): SupabaseClient {
  client ??= createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/**
 * Ο συνδεδεμένος χρήστης του request, ή `null` (→ 401).
 * Επαληθεύει την υπογραφή και τη λήξη του JWT (`getClaims`), δεν εμπιστεύεται απλώς το περιεχόμενό του.
 * Mock (χωρίς Supabase env): πάντα ο demo χρήστης, για να δουλεύει το demo χωρίς backend.
 */
export async function getRequestUserId(request: Request): Promise<string | null> {
  if (!SUPABASE_URL || !SUPABASE_KEY) return DEMO_USERS[0]?.id ?? "demo-user";

  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return null;

  // Ένα χαλασμένο token κάνει το getClaims να ΠΕΤΑΕΙ (όχι μόνο `error`): πάντα null → 401, ποτέ 500.
  try {
    const { data, error } = await sb().auth.getClaims(token);
    const claims = data?.claims;
    if (error || !claims?.sub || claims.role !== "authenticated") return null;
    return claims.sub;
  } catch {
    return null;
  }
}
