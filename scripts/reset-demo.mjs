// Επαναφορά του demo: σβήνει likes, συνομιλίες (και τα μηνύματά τους) και αποκλεισμούς ανάμεσα στους
// ΦΑΝΤΑΣΤΙΚΟΥΣ demo χρήστες, ώστε το demo να ξεκινά «χωρίς match». Δεν αγγίζει προφίλ, απαντήσεις, ρυθμίσεις.
// Ιδιοκτησία: branch `backend`.
//
//   node --env-file=.env.development.local --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/reset-demo.mjs
//
// Χρειάζεται SUPABASE_SECRET_KEY (μόνο εδώ, ποτέ στον browser).

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("Λείπουν env vars: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY.");
  process.exit(1);
}
const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: demo, error } = await admin.from("demo_accounts").select("user_id");
if (error) {
  console.error(`✗ demo λογαριασμοί: ${error.message}`);
  process.exit(1);
}
const ids = demo.map((d) => d.user_id);

// Συνομιλίες όπου ΟΛΑ τα μέλη είναι demo χρήστες
const { data: members } = await admin.from("conversation_members").select("conversation_id, user_id");
const byConv = new Map();
for (const m of members ?? []) byConv.set(m.conversation_id, [...(byConv.get(m.conversation_id) ?? []), m.user_id]);
const convs = [...byConv].filter(([, users]) => users.every((u) => ids.includes(u))).map(([id]) => id);

// Ηχογραφήσεις αυτών των συνομιλιών
for (const conv of convs) {
  const { data: files } = await admin.storage.from("voice-messages").list(conv);
  if (files?.length) await admin.storage.from("voice-messages").remove(files.map((f) => `${conv}/${f.name}`));
}
if (convs.length) await admin.from("conversations").delete().in("id", convs);
await admin.from("likes").delete().in("from_id", ids).in("to_id", ids);
await admin.from("blocks").delete().in("blocker_id", ids).in("blocked_id", ids);

console.log(`✓ Σβήστηκαν ${convs.length} συνομιλίες και όλα τα likes/αποκλεισμοί ανάμεσα στους demo χρήστες.`);
