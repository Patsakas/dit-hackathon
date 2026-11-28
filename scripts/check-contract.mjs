// Ελέγχει το συμβόλαιο επικοινωνίας: κάθε ζευγάρι του src/lib/scenarios.ts
// πάνω στα planDelivery / planLiveDelivery / defaultPreferencesFor.
// Τρέχει με: npm run check:contract (Node ≥ 22.18 / 24, που διαβάζει TypeScript χωρίς build).
// Κοινό αρχείο (όχι μόνο του backend): βλ. CLAUDE.md §2.

import { planDelivery, planLiveDelivery } from "../src/features/bridge/delivery.ts";
import { defaultPreferencesFor } from "../src/features/accessibility/defaults.ts";
import { DEMO_ACCESSIBILITY, DEMO_USERS } from "../src/lib/demo-data.ts";
import { LIVE_SCENARIOS, MESSAGE_SCENARIOS, PERSONAS } from "../src/lib/scenarios.ts";

const NO_NEEDS = { vision: "none", hearing: "none", speech: "none", mobility: "none", dexterity: "none", cognitive: "none" };

function resolve(personaId) {
  const p = PERSONAS[personaId];
  if (!p) throw new Error(`Άγνωστο persona: ${personaId}`);
  if (p.demoUserId) {
    const profile = DEMO_ACCESSIBILITY.find((a) => a.userId === p.demoUserId);
    const user = DEMO_USERS.find((u) => u.id === p.demoUserId);
    if (!profile || !user) throw new Error(`Δεν υπάρχει demo χρήστης ${p.demoUserId}`);
    return { profile, user };
  }
  const needs = { ...NO_NEEDS, ...p.needs };
  const profile = { userId: personaId, needs, prefs: { ...defaultPreferencesFor(needs), ...p.prefs } };
  const user = { id: personaId, displayName: p.label, voiceId: p.voiceId };
  return { profile, user };
}

function diff(plan, expect) {
  return Object.entries(expect)
    .filter(([key, value]) => plan[key] !== value)
    .map(([key, value]) => `${key}: αναμενόταν ${JSON.stringify(value)}, βγήκε ${JSON.stringify(plan[key])}`);
}

let failures = 0;
const report = (id, from, to, problems, why) => {
  const title = `${id.padEnd(4)} ${PERSONAS[from].label} → ${PERSONAS[to].label}`;
  if (problems.length === 0) {
    console.log(`  ✓ ${title}`);
  } else {
    failures++;
    console.log(`  ✗ ${title}\n      ${why}\n      - ${problems.join("\n      - ")}`);
  }
};

console.log("Μηνύματα (planDelivery):");
for (const s of MESSAGE_SCENARIOS) {
  const sender = resolve(s.from);
  const recipient = resolve(s.to);
  const kind = s.kind ?? sender.profile.prefs.sendMode;
  const message = {
    id: s.id,
    conversationId: "c",
    senderId: sender.user.id,
    createdAt: "2026-11-28T10:00:00.000Z",
    kind,
    text: "Γεια σου!",
    audioUrl: kind === "voice" && s.withAudio !== false ? "audio-ref" : undefined,
  };
  const plan = planDelivery(message, recipient.profile, sender.user, Boolean(s.own));
  report(s.id, s.from, s.to, diff(plan, s.expect), s.why);
}

console.log("\nLive mode (planLiveDelivery):");
for (const s of LIVE_SCENARIOS) {
  const sender = resolve(s.from);
  const recipient = resolve(s.to);
  const base = { senderId: sender.user.id, at: 0 };
  const event = {
    "caption-partial": { ...base, type: "caption", text: "Γεια σ", final: false },
    "caption-final": { ...base, type: "caption", text: "Γεια σου!", final: true },
    typed: { ...base, type: "typed", text: "Γεια σου!" },
    typing: { ...base, type: "typing" },
    presence: { ...base, type: "presence", status: "joined" },
    "sign-partial": { ...base, type: "caption", via: "sign", gloss: ["ΕΓΩ", "ΘΕΛΩ"], text: "ΕΓΩ · ΘΕΛΩ", final: false },
    "sign-final": { ...base, type: "caption", via: "sign", gloss: ["ΕΓΩ", "ΘΕΛΩ", "ΚΑΦΕ"], text: "Θέλω καφέ.", final: true },
  }[s.event];
  const plan = planLiveDelivery(event, recipient.profile, sender.user, { colocated: Boolean(s.colocated) });
  report(s.id, s.from, s.to, diff(plan, s.expect), s.why);
}

const total = MESSAGE_SCENARIOS.length + LIVE_SCENARIOS.length;
console.log(`\n${failures === 0 ? "✓" : "✗"} ${total - failures}/${total} σενάρια περνάνε.`);
if (failures > 0) {
  console.log("Αν η αλλαγή είναι σκόπιμη: ενημέρωσε ΜΑΖΙ το src/lib/scenarios.ts και το docs/communication-contract.md.");
  process.exit(1);
}
