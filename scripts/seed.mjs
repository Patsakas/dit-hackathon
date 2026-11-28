// Seed του Supabase με τους ΦΑΝΤΑΣΤΙΚΟΥΣ demo χρήστες και χώρους του src/lib/demo-data.ts.
// Ιδιοκτησία: branch `backend`. Μπορεί να τρέξει ξανά (idempotent).
//
//   node --env-file=.env.local --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/seed.mjs
//
// Χρειάζεται: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, NEXT_PUBLIC_DEMO_PASSWORD.
// Το SUPABASE_SECRET_KEY παρακάμπτει το RLS: χρησιμοποιείται ΜΟΝΟ εδώ, ποτέ στον browser.

import { createClient } from "@supabase/supabase-js";
import { DEMO_DATING } from "../src/features/data/dating-demo.ts";
import { DEMO_ACCESSIBILITY, DEMO_PLACES, DEMO_USERS } from "../src/lib/demo-data.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
const password = process.env.NEXT_PUBLIC_DEMO_PASSWORD;

if (!url || !secretKey || !password) {
  console.error("Λείπουν env vars: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, NEXT_PUBLIC_DEMO_PASSWORD (βλ. .env.example).");
  process.exit(1);
}

const admin = createClient(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });

/** "demo-maria" → "maria@demo.unify" (το supabase.ts κάνει την αντίστροφη αντιστοίχιση). */
const emailFor = (slug) => `${slug.replace(/^demo-/, "")}@demo.unify`;

function check(error, what) {
  if (error) {
    console.error(`✗ ${what}: ${error.message}`);
    process.exit(1);
  }
}

// Υπάρχοντες χρήστες, για να μη δημιουργηθούν διπλοί
const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
check(listError, "λίστα χρηστών");
const existing = new Map(list.users.map((u) => [u.email, u.id]));

for (const [index, user] of DEMO_USERS.entries()) {
  const email = emailFor(user.id);
  let id = existing.get(email);

  if (id) {
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    check(error, `κωδικός ${email}`);
  } else {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    check(error, `δημιουργία ${email}`);
    id = data.user.id;
  }

  const { error: profileError } = await admin.from("profiles").upsert({
    id,
    display_name: user.displayName,
    age: user.age,
    gender: user.gender ?? null,
    area: user.area ?? null,
    bio: user.bio ?? null,
    interests: user.interests,
    avatar_url: user.avatarUrl ?? null,
    avatar_alt: user.avatarAlt ?? null,
    communication_summary: user.communicationSummary,
    disability_note: user.disabilityNote ?? null,
    voice_id: user.voiceId ?? null,
    visible_in_discover: user.visibleInDiscover,
    verified: user.verified,
  });
  check(profileError, `προφίλ ${email}`);

  const a11y = DEMO_ACCESSIBILITY.find((a) => a.userId === user.id);
  if (a11y) {
    const { error } = await admin
      .from("accessibility_profiles")
      .upsert({ user_id: id, needs: a11y.needs, prefs: a11y.prefs, updated_at: new Date().toISOString() });
    check(error, `accessibility profile ${email}`);
  }

  const { error: demoError } = await admin
    .from("demo_accounts")
    .upsert({ user_id: id, slug: user.id, email, sort_order: index });
  check(demoError, `demo λογαριασμός ${email}`);

  // Γνωριμίες: πρόθεση και απαντήσεις (χωρίς ηχογραφήσεις: ακούγονται με TTS στη φωνή του χρήστη)
  const dating = DEMO_DATING[user.id];
  if (dating) {
    const { error: intentsError } = await admin.from("user_intents").upsert({
      user_id: id,
      friendship: dating.intents.includes("friendship"),
      relationship: dating.intents.includes("relationship"),
      intimacy: dating.intents.includes("intimacy"),
    });
    check(intentsError, `πρόθεση ${email}`);
    await admin.from("prompt_answers").delete().eq("user_id", id);
    const { error: answersError } = await admin.from("prompt_answers").insert(
      dating.answers.map((a) => ({ user_id: id, position: a.position, prompt_id: a.promptId, kind: a.kind, text: a.text })),
    );
    check(answersError, `απαντήσεις ${email}`);
  }

  // Χωρίς δεδομένα αναπηρίας στο log
  console.log(`✓ ${user.displayName} (${email})`);
}

const { error: placesError } = await admin.from("places").upsert(
  DEMO_PLACES.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    area: p.area,
    address: p.address,
    features: p.features,
    verified: p.verified,
    notes: p.notes ?? null,
  })),
);
check(placesError, "χώροι");
console.log(`✓ ${DEMO_PLACES.length} χώροι`);
console.log("Έτοιμο.");
