/**
 * ΜΟΝΟ στο development: διάγνωση της βιντεοκλήσης από ΟΛΕΣ τις συσκευές (και το κινητό, που δεν έχει κονσόλα).
 * Γράφει καταστάσεις σύνδεσης (ICE, διαδρομές, αν φτάνει εικόνα) σε αρχείο του υπολογιστή. Ποτέ περιεχόμενο
 * μηνυμάτων ή υπότιτλων. Σε production δεν κάνει τίποτα.
 */

import { appendFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const CALL_LOG = path.join(os.tmpdir(), "unify-call-debug.log");

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== "development") return new Response(null, { status: 204 });
  const body = (await request.json().catch(() => null)) as { device?: string; items?: unknown[] } | null;
  if (!body?.items?.length) return new Response(null, { status: 204 });
  const time = new Date().toISOString().slice(11, 23);
  const lines = body.items.slice(0, 50).map((item) => `${time} [${String(body.device).slice(0, 40)}] ${JSON.stringify(item).slice(0, 400)}`);
  await appendFile(CALL_LOG, lines.join("\n") + "\n").catch(() => {});
  return new Response(null, { status: 204 });
}
