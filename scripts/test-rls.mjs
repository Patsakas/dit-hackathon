// Απόδειξη ότι το RLS κρατάει (docs/tasks/backend.md §3). Τρέχει πάνω στο πραγματικό Supabase, ΜΕΤΑ το seed.
// Ιδιοκτησία: branch `backend`. Το αποτέλεσμα μπαίνει στο PR.
//
//   node --env-file=.env.local --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/test-rls.mjs
//
// Συνδέεται με το PUBLISHABLE key, όπως ο browser (το RLS ισχύει κανονικά).
// Αν υπάρχει SUPABASE_SECRET_KEY, στο τέλος σβήνει τα δοκιμαστικά μηνύματα.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const password = process.env.NEXT_PUBLIC_DEMO_PASSWORD;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !key || !password) {
  console.error("Λείπουν env vars: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_DEMO_PASSWORD.");
  process.exit(1);
}

const newClient = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(email) {
  const client = newClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Σύνδεση ${email}: ${error.message} (έτρεξε το seed;)`);
  return { client, id: data.user.id };
}

const results = [];
function expect(name, ok, detail = "") {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail && !ok ? `  → ${detail}` : ""}`);
}

const maria = await signIn("maria@demo.unify");
const dimitris = await signIn("dimitris@demo.unify");
const nikos = await signIn("nikos@demo.unify");
const anon = newClient();
const createdMessageIds = [];

console.log("\n── Accessibility profile (Ι3: ΜΟΝΟ ο κάτοχος) ──");
{
  const own = await maria.client.from("accessibility_profiles").select("user_id").eq("user_id", maria.id);
  expect("Η Μαρία διαβάζει το δικό της", own.data?.length === 1, JSON.stringify(own.error));

  const other = await maria.client.from("accessibility_profiles").select("*").eq("user_id", dimitris.id);
  expect("Η Μαρία ΔΕΝ διαβάζει του Δημήτρη", !other.error && other.data.length === 0, `${other.data?.length} γραμμές`);

  const all = await maria.client.from("accessibility_profiles").select("user_id");
  expect(
    "Χωρίς φίλτρο, η Μαρία βλέπει ΜΟΝΟ το δικό της",
    all.data?.length === 1 && all.data[0].user_id === maria.id,
    `${all.data?.length} γραμμές`,
  );

  const upd = await maria.client
    .from("accessibility_profiles")
    .update({ prefs: {} })
    .eq("user_id", dimitris.id)
    .select();
  expect("Η Μαρία ΔΕΝ αλλάζει του Δημήτρη", (upd.data?.length ?? 0) === 0, `${upd.data?.length} γραμμές άλλαξαν`);

  const ins = await maria.client
    .from("accessibility_profiles")
    .upsert({ user_id: dimitris.id, needs: {}, prefs: {} });
  expect("Η Μαρία ΔΕΝ γράφει profile για λογαριασμό του Δημήτρη", Boolean(ins.error));

  const anonRead = await anon.from("accessibility_profiles").select("*");
  expect("Χωρίς σύνδεση: κανένα accessibility profile", Boolean(anonRead.error) || anonRead.data.length === 0);
}

console.log("\n── Προφίλ ──");
{
  const verified = await maria.client.from("profiles").update({ verified: true }).eq("id", maria.id);
  expect("Η Μαρία ΔΕΝ αλλάζει μόνη της το «verified»", Boolean(verified.error));

  const other = await maria.client.from("profiles").update({ bio: "x" }).eq("id", dimitris.id).select();
  expect("Η Μαρία ΔΕΝ αλλάζει το προφίλ του Δημήτρη", (other.data?.length ?? 0) === 0);

  const anonProfiles = await anon.from("profiles").select("id");
  expect("Χωρίς σύνδεση: κανένα προφίλ (εκτός από τη λίστα demo)", Boolean(anonProfiles.error) || anonProfiles.data.length === 0);
}

console.log("\n── Συνομιλίες & μηνύματα ──");
let conversationId;
{
  const early = await maria.client.rpc("get_or_create_conversation", { other_user_id: dimitris.id });
  expect("Χωρίς match: ΔΕΝ ανοίγει συνομιλία", Boolean(early.error));

  const likeA = await maria.client.rpc("send_like", { to_user: dimitris.id, comment: "RLS test: like" });
  expect("Like της Μαρίας: ακόμα χωρίς match", likeA.data?.matched === false, JSON.stringify(likeA.error ?? likeA.data));
  const direct = await maria.client.from("likes").select("*");
  expect("Τα likes δεν διαβάζονται απευθείας", Boolean(direct.error) || direct.data.length === 0);
  const nosy = await nikos.client.rpc("like_state", { other: maria.id });
  expect("Ο Νίκος δεν βλέπει likes άλλων", !nosy.data?.liked_me, JSON.stringify(nosy.data));

  const likeB = await dimitris.client.rpc("send_like", { to_user: maria.id });
  expect("Αμοιβαίο like → match + συνομιλία", likeB.data?.matched === true && Boolean(likeB.data?.conversation_id), JSON.stringify(likeB.error ?? likeB.data));
  conversationId = likeB.data?.conversation_id;
  const first = await dimitris.client.from("messages").select("sender_id, text").eq("conversation_id", conversationId);
  expect(
    "Το σχόλιο του like είναι το πρώτο μήνυμα, με αποστολέα τη Μαρία",
    first.data?.length === 1 && first.data[0].sender_id === maria.id,
    JSON.stringify(first.error ?? first.data),
  );

  const a = await maria.client.rpc("get_or_create_conversation", { other_user_id: dimitris.id });
  const b = await dimitris.client.rpc("get_or_create_conversation", { other_user_id: maria.id });
  expect("Ένα μοναδικό conversation ανά ζεύγος", a.data === conversationId && b.data === conversationId, JSON.stringify(a.error ?? b.error));

  const sent = await maria.client
    .from("messages")
    .insert({ conversation_id: conversationId, kind: "text", text: "RLS test", sender_id: dimitris.id })
    .select("id, sender_id")
    .single();
  if (sent.data) createdMessageIds.push(sent.data.id);
  expect(
    "Το sender_id βγαίνει από το session (όχι από τον client)",
    sent.data?.sender_id === maria.id,
    JSON.stringify(sent.error ?? sent.data),
  );

  const empty = await maria.client.from("messages").insert({ conversation_id: conversationId, kind: "text", text: "   " });
  expect("Κενό μήνυμα απορρίπτεται (Ι1)", Boolean(empty.error));

  const outsiderRead = await nikos.client.from("messages").select("id").eq("conversation_id", conversationId);
  expect("Ο Νίκος ΔΕΝ διαβάζει ξένη συνομιλία", !outsiderRead.error && outsiderRead.data.length === 0);

  const outsiderWrite = await nikos.client
    .from("messages")
    .insert({ conversation_id: conversationId, kind: "text", text: "εισβολή" });
  expect("Ο Νίκος ΔΕΝ γράφει σε ξένη συνομιλία", Boolean(outsiderWrite.error));

  const edit = await maria.client.from("messages").update({ text: "αλλαγμένο" }).eq("conversation_id", conversationId);
  expect("Τα μηνύματα δεν αλλάζουν μετά την αποστολή", Boolean(edit.error));

  const upload = await nikos.client.storage
    .from("voice-messages")
    .upload(`${conversationId}/test.webm`, new Blob(["x"], { type: "audio/webm" }), { contentType: "audio/webm" });
  expect("Ο Νίκος ΔΕΝ ανεβάζει ηχογράφηση σε ξένη συνομιλία", Boolean(upload.error));
}

console.log("\n── Χώροι για ζευγάρι (places_for_pair) ──");
{
  const pair = await maria.client.rpc("places_for_pair", { other_user_id: dimitris.id });
  expect("Η Μαρία παίρνει κοινούς χώρους με τον Δημήτρη", !pair.error && Array.isArray(pair.data), JSON.stringify(pair.error));
  const placeColumns = new Set(["id", "name", "category", "area", "address", "features", "verified", "notes"]);
  expect(
    "Η απάντηση περιέχει ΜΟΝΟ στοιχεία χώρων (καμία ανάγκη)",
    (pair.data ?? []).every((row) => Object.keys(row).every((k) => placeColumns.has(k))),
  );

  const stranger = await nikos.client.rpc("places_for_pair", { other_user_id: maria.id });
  expect("Ο Νίκος ΔΕΝ ρωτά για τη Μαρία χωρίς κοινή συνομιλία", Boolean(stranger.error));

  const anonPair = await anon.rpc("places_for_pair", { other_user_id: maria.id });
  expect("Χωρίς σύνδεση: όχι places_for_pair", Boolean(anonPair.error));
}

console.log("\n── Αποκλεισμός ──");
{
  const block = await dimitris.client.from("blocks").insert({ blocker_id: dimitris.id, blocked_id: maria.id });
  expect("Ο Δημήτρης μπλοκάρει τη Μαρία", !block.error, JSON.stringify(block.error));

  const send = await maria.client.from("messages").insert({ conversation_id: conversationId, kind: "text", text: "γεια" });
  expect("Η Μαρία ΔΕΝ μπορεί πια να του στείλει", Boolean(send.error));

  const discover = await maria.client.from("profiles").select("id").eq("visible_in_discover", true);
  expect("Ο Δημήτρης εξαφανίζεται από την Ανακάλυψη της Μαρίας", !discover.data?.some((p) => p.id === dimitris.id));

  const seeBlocks = await maria.client.from("blocks").select("*");
  expect("Η Μαρία δεν βλέπει ποιος την έχει μπλοκάρει", (seeBlocks.data?.length ?? 0) === 0);

  await dimitris.client.from("blocks").delete().eq("blocked_id", maria.id); // επαναφορά για το demo
}

// Επαναφορά: το demo πρέπει να ξεκινά «χωρίς match» (σβήνει τη συνομιλία και τα likes του τεστ).
if (secretKey) {
  const admin = createClient(url, secretKey, { auth: { persistSession: false } });
  if (conversationId) await admin.from("conversations").delete().eq("id", conversationId);
  await admin.from("likes").delete().in("from_id", [maria.id, dimitris.id]).in("to_id", [maria.id, dimitris.id]);
} else {
  console.log("\n(Χωρίς SUPABASE_SECRET_KEY: τρέξε scripts/reset-demo.mjs για να καθαρίσει το match του τεστ.)");
}

const failed = results.filter((ok) => !ok).length;
console.log(`\n${results.length - failed}/${results.length} έλεγχοι πέρασαν.`);
process.exit(failed ? 1 : 0);
