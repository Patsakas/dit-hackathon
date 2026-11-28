/**
 * Demo απαντήσεις και προθέσεις για τους ΦΑΝΤΑΣΤΙΚΟΥΣ demo χρήστες (src/lib/demo-data.ts).
 * Τα χρησιμοποιούν το mock και το scripts/seed.mjs. Ιδιοκτησία: branch `backend`.
 * Χωρίς ηχογραφήσεις: οι «φωνητικές» απαντήσεις ακούγονται με TTS στη φωνή του χρήστη, και το λέμε.
 */

import type { Intent, NewPromptAnswer } from "./dating";

export const DEMO_DATING: Record<string, { intents: Intent[]; answers: NewPromptAnswer[] }> = {
  "demo-dimitris": {
    intents: ["friendship", "relationship"],
    answers: [
      {
        position: 1,
        promptId: "saturday",
        kind: "voice",
        text: "Πρωινό με φίλους στη γειτονιά, μπάλα στο ραδιόφωνο και το βράδυ κάποια συναυλία.",
      },
      {
        position: 2,
        promptId: "together",
        kind: "voice",
        text: "Να βρούμε ένα καινούργιο podcast και να το συζητήσουμε πίνοντας καφέ.",
      },
    ],
  },
  "demo-maria": {
    intents: ["friendship", "relationship"],
    answers: [
      {
        position: 1,
        promptId: "saturday",
        kind: "text",
        text: "Σινεμά το απόγευμα και μετά επιτραπέζια με την παρέα μέχρι αργά.",
      },
      { position: 2, promptId: "laugh", kind: "text", text: "Τις αστείες μεταγλωττίσεις στις παλιές ταινίες." },
    ],
  },
  "demo-nikos": {
    intents: ["friendship"],
    answers: [
      {
        position: 1,
        promptId: "together",
        kind: "text",
        text: "Να μαγειρέψουμε κάτι καινούργιο και μετά ένα παιχνίδι στο PlayStation.",
      },
    ],
  },
  "demo-eleni": {
    intents: ["friendship", "relationship"],
    answers: [
      {
        position: 1,
        promptId: "place",
        kind: "voice",
        text: "Το Πεδίον του Άρεως, με καφέ και ένα καλό βιβλίο.",
      },
    ],
  },
  "demo-giannis": {
    intents: ["friendship"],
    answers: [{ position: 1, promptId: "saturday", kind: "text", text: "Βόλτα με τον σκύλο μου στο πάρκο." }],
  },
};
