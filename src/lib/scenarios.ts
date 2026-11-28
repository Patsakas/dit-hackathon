/**
 * ΣΥΜΒΟΛΑΙΟ ΕΠΙΚΟΙΝΩΝΙΑΣ σε μορφή που ελέγχεται αυτόματα.
 * Κάθε γραμμή είναι ένα ζευγάρι από το docs/communication-contract.md.
 * Το τρέχει το `npm run check:contract` (και το CI) πάνω στα `planDelivery`, `planLiveDelivery`
 * και `defaultPreferencesFor`.
 *
 * Κοινό αρχείο: αν αλλάξει μια συμπεριφορά, αλλάζουν ΜΑΖΙ το σενάριο, ο κώδικας και το έγγραφο,
 * με συμφωνία της ομάδας.
 * ⚠️ Μόνο `import type` εδώ: το διαβάζει και το Node χωρίς bundler.
 */

import type { AccessibilityNeeds, AccessibilityPreferences, DeliveryPlan, LiveDeliveryPlan } from "@/lib/types";

export interface Persona {
  label: string;
  /** Demo λογαριασμός (παίρνει προφίλ και φωνή από το demo-data.ts)… */
  demoUserId?: string;
  /** …ή ανάγκες, με τις προεπιλεγμένες ρυθμίσεις του `defaultPreferencesFor`. */
  needs?: Partial<AccessibilityNeeds>;
  prefs?: Partial<AccessibilityPreferences>;
  voiceId?: string;
}

export const PERSONAS = {
  maria: { label: "Μαρία (μη ομιλούσα)", demoUserId: "demo-maria" },
  dimitris: { label: "Δημήτρης (τυφλός)", demoUserId: "demo-dimitris" },
  nikos: { label: "Νίκος (Κωφός)", demoUserId: "demo-nikos" },
  eleni: { label: "Ελένη (αμαξίδιο, υπαγορεύει)", demoUserId: "demo-eleni" },
  giannis: { label: "Γιάννης (Εύκολη Ανάγνωση)", demoUserId: "demo-giannis" },
  blind2: { label: "Τυφλός χρήστης", needs: { vision: "blind" }, voiceId: "el-male-1" },
  deaf2: { label: "Κωφός χρήστης", needs: { hearing: "deaf" } },
  nonSpeaking2: { label: "Μη ομιλών χρήστης", needs: { speech: "non_speaking" } },
  deafblind: { label: "Κωφοτυφλός (οθόνη braille)", needs: { vision: "blind", hearing: "deaf" } },
  hardOfHearing: { label: "Βαρήκοος", needs: { hearing: "hard_of_hearing" } },
  lowVision: { label: "Χαμηλή όραση", needs: { vision: "low_vision" } },
  wheelchair: { label: "Χρησιμοποιεί αμαξίδιο (καμία ανάγκη επικοινωνίας)", needs: { mobility: "wheelchair" } },
} satisfies Record<string, Persona>;

export type PersonaId = keyof typeof PERSONAS;

export interface MessageScenario {
  id: string;
  from: PersonaId;
  to: PersonaId;
  /** Default: το `sendMode` του αποστολέα. */
  kind?: "text" | "voice";
  /** Για φωνητικά: υπάρχει η αρχική ηχογράφηση (`audioUrl`); Default: true. */
  withAudio?: boolean;
  /** Ο αποστολέας βλέπει το δικό του μήνυμα. */
  own?: boolean;
  expect: Partial<DeliveryPlan>;
  why: string;
}

export interface LiveScenario {
  id: string;
  from: PersonaId;
  to: PersonaId;
  event: "caption-partial" | "caption-final" | "typed" | "typing" | "presence" | "sign-partial" | "sign-final";
  colocated?: boolean;
  expect: Partial<LiveDeliveryPlan>;
  why: string;
}

export const MESSAGE_SCENARIOS: MessageScenario[] = [
  // ── Μη ομιλών ↔ Τυφλός (το demo) ──
  {
    id: "M1", from: "maria", to: "dimitris",
    expect: { speak: true, autoPlay: true, audioSource: "tts", voiceId: "el-female-1", announce: false, isTranscript: false },
    why: "Γράφει → ο τυφλός το ακούει αυτόματα με τη φωνή της. Όχι aria-live, για να μην ακουστεί διπλά.",
  },
  {
    id: "M2", from: "dimitris", to: "maria",
    expect: { speak: false, announce: true, isTranscript: true },
    why: "Μιλάει → STT → εκείνη διαβάζει τη μεταγραφή, με ετικέτα «Μεταγραφή φωνής».",
  },
  // ── Κωφός ↔ Τυφλός ──
  {
    id: "M3", from: "nikos", to: "dimitris",
    expect: { speak: true, autoPlay: true, audioSource: "tts", voiceId: undefined, announce: false },
    why: "Γράφει → TTS. Δεν έχει διαλέξει φωνή, οπότε παίζει η ουδέτερη προεπιλογή.",
  },
  {
    id: "M4", from: "dimitris", to: "nikos",
    expect: { speak: false, announce: true, isTranscript: true, visualAlert: true },
    why: "Μιλάει → ο Κωφός διαβάζει τη μεταγραφή και παίρνει οπτική ειδοποίηση.",
  },
  // ── Κωφός ↔ Κωφός ──
  {
    id: "M5", from: "nikos", to: "deaf2",
    expect: { speak: false, announce: true, visualAlert: true, isTranscript: false },
    why: "Κείμενο → κείμενο, χωρίς περιττή μετατροπή. Μόνο οπτικές ειδοποιήσεις.",
  },
  // ── Τυφλός ↔ Τυφλός ──
  {
    id: "M6", from: "dimitris", to: "blind2",
    expect: { speak: true, autoPlay: true, audioSource: "original", announce: false, isTranscript: true },
    why: "Φωνή → φωνή: ακούει την ΑΛΗΘΙΝΗ φωνή του. Το κείμενο αποθηκεύεται ούτως ή άλλως.",
  },
  {
    id: "M7", from: "dimitris", to: "blind2", withAudio: false,
    expect: { speak: true, audioSource: "tts", voiceId: "el-male-1" },
    why: "Αν το upload της ηχογράφησης απέτυχε: TTS της μεταγραφής με τη φωνή του. Τίποτα δεν χάνεται.",
  },
  // ── Μη ομιλών ↔ Μη ομιλών, Μη ομιλών ↔ Κωφός ──
  {
    id: "M8", from: "maria", to: "nonSpeaking2",
    expect: { speak: false, announce: true },
    why: "Κείμενο → κείμενο.",
  },
  {
    id: "M9", from: "maria", to: "nikos",
    expect: { speak: false, announce: true, visualAlert: true },
    why: "Κείμενο → κείμενο, με οπτική ειδοποίηση.",
  },
  // ── Βαρήκοος ──
  {
    id: "M10", from: "nikos", to: "hardOfHearing",
    expect: { speak: false, visualAlert: true },
    why: "Κείμενο → κείμενο.",
  },
  {
    id: "M11", from: "dimitris", to: "hardOfHearing",
    expect: { speak: true, autoPlay: false, audioSource: "original", announce: true, isTranscript: true },
    why: "Φωνή → και κείμενο και κουμπί ▶ για την αληθινή φωνή («both»).",
  },
  // ── Κωφοτυφλός (οθόνη braille) ──
  {
    id: "M12", from: "dimitris", to: "deafblind",
    expect: { speak: false, autoPlay: false, announce: true, isTranscript: true },
    why: "Φωνή → μεταγραφή, που το screen reader στέλνει στην οθόνη braille. Ποτέ ήχος.",
  },
  {
    id: "M13", from: "maria", to: "deafblind",
    expect: { speak: false, autoPlay: false, announce: true },
    why: "Κείμενο → braille. (Παλιό bug: οι προεπιλογές έδιναν ήχο σε κωφοτυφλό.)",
  },
  {
    id: "M14", from: "deafblind", to: "dimitris", kind: "text",
    expect: { speak: true, autoPlay: true, audioSource: "tts", announce: false },
    why: "Γράφει με πληκτρολόγιο braille → ο τυφλός το ακούει.",
  },
  // ── Εύκολη Ανάγνωση ──
  {
    id: "M15", from: "maria", to: "giannis",
    expect: { easyRead: true, speak: true, autoPlay: false, announce: true },
    why: "Απλοποίηση + το πρωτότυπο ένα πάτημα μακριά, και ▶ αν θέλει να το ακούσει.",
  },
  {
    id: "M16", from: "giannis", to: "dimitris",
    expect: { easyRead: false, speak: true, autoPlay: true },
    why: "Ο Γιάννης στέλνει κανονικά. Η απλοποίηση αφορά μόνο ό,τι ΛΑΜΒΑΝΕΙ ο ίδιος.",
  },
  // ── Περιορισμένη χρήση χεριών (υπαγόρευση) ↔ Τυφλός ──
  {
    id: "M17", from: "eleni", to: "dimitris",
    expect: { speak: true, autoPlay: true, audioSource: "original", voiceId: "el-female-2", isTranscript: true, announce: false },
    why: "Υπαγορεύει → ο τυφλός ακούει την αληθινή της φωνή.",
  },
  {
    id: "M18", from: "dimitris", to: "eleni",
    expect: { speak: true, autoPlay: false, audioSource: "original", announce: true },
    why: "Μιλάει → εκείνη διαβάζει ή πατάει ▶.",
  },
  // ── Χαμηλή όραση, αμαξίδιο ──
  {
    id: "M19", from: "nikos", to: "lowVision",
    expect: { speak: false, announce: true },
    why: "Κείμενο (μεγάλα γράμματα, υψηλή αντίθεση από τις ρυθμίσεις του). ▶ μόνο αν το ζητήσει.",
  },
  {
    id: "M20", from: "nikos", to: "wheelchair",
    expect: { speak: false, announce: true, visualAlert: false },
    why: "Αναπηρία που δεν αφορά την επικοινωνία: καμία μετατροπή.",
  },
  // ── Τα δικά μου μηνύματα ──
  {
    id: "M21", from: "dimitris", to: "dimitris", own: true,
    expect: { speak: false, autoPlay: false, announce: false, isTranscript: true },
    why: "Βλέπω τη μεταγραφή της φωνής μου, για να ξέρω τι ακριβώς στάλθηκε.",
  },
];

export const LIVE_SCENARIOS: LiveScenario[] = [
  {
    id: "L1", from: "dimitris", to: "maria", event: "caption-partial",
    expect: { show: true, announce: false, speak: false },
    why: "Ζωντανός υπότιτλος όσο μιλάει: μόνο οπτικά.",
  },
  {
    id: "L2", from: "dimitris", to: "maria", event: "caption-final",
    expect: { show: true, announce: true, speak: false },
    why: "Τελική φράση: ανακοινώνεται μία φορά.",
  },
  {
    id: "L3", from: "maria", to: "dimitris", event: "typed",
    expect: { speak: true, voiceId: "el-female-1", announce: false },
    why: "Γράφει → εκφωνείται αμέσως στον τυφλό με τη φωνή της.",
  },
  {
    id: "L4", from: "maria", to: "dimitris", event: "typing",
    expect: { show: true, announce: false, speak: false },
    why: "«Η Μαρία γράφει…» σε role=status που αλλάζει μόνο αρχή/τέλος.",
  },
  {
    id: "L5", from: "dimitris", to: "nikos", event: "caption-final",
    expect: { speak: false, announce: true, visualAlert: true },
    why: "Κωφός ↔ τυφλός, ζωντανά: ο Κωφός διαβάζει υπότιτλους.",
  },
  {
    id: "L6", from: "nikos", to: "dimitris", event: "typed",
    expect: { speak: true, voiceId: undefined, announce: false },
    why: "Ο Κωφός γράφει → ο τυφλός ακούει.",
  },
  {
    id: "L7", from: "nikos", to: "deaf2", event: "typed",
    expect: { speak: false, announce: true, visualAlert: true },
    why: "Κωφός ↔ Κωφός, ζωντανά: γραπτή συνομιλία.",
  },
  {
    id: "L8", from: "dimitris", to: "blind2", event: "caption-final",
    expect: { speak: true, announce: false },
    why: "Τυφλός ↔ τυφλός από απόσταση: TTS της φράσης (το MVP δεν μεταδίδει ροή ήχου).",
  },
  {
    id: "L9", from: "dimitris", to: "blind2", event: "caption-final", colocated: true,
    expect: { speak: false, announce: false },
    why: "Στο ίδιο τραπέζι ακούει ήδη την αληθινή φωνή: τίποτα διπλό.",
  },
  {
    id: "L10", from: "maria", to: "dimitris", event: "typed", colocated: true,
    expect: { speak: true },
    why: "Στο ίδιο τραπέζι: το κινητό του διαβάζει ό,τι γράφει εκείνη.",
  },
  {
    id: "L11", from: "dimitris", to: "deafblind", event: "caption-final", colocated: true,
    expect: { speak: false, announce: true },
    why: "Ο κωφοτυφλός δεν ακούει τη φωνή, ούτε από κοντά: braille.",
  },
  {
    id: "L12", from: "maria", to: "giannis", event: "typed",
    expect: { easyRead: true, speak: true, announce: false },
    why: "Εύκολη Ανάγνωση και στο live (μόνο στα τελικά).",
  },
  {
    id: "L13", from: "maria", to: "deafblind", event: "typed",
    expect: { speak: false, announce: true },
    why: "Γραπτό → braille.",
  },
  {
    id: "L14", from: "nikos", to: "dimitris", event: "presence",
    expect: { show: true, announce: true, speak: false },
    why: "«Ο Νίκος μπήκε στη συζήτηση».",
  },
  // ── Νοηματική (ΕΝΓ) από την κάμερα: §3.7 ──
  {
    id: "L15", from: "nikos", to: "dimitris", event: "sign-final",
    expect: { speak: true, announce: false },
    why: "Ο Κωφός κάνει νοήματα → ο τυφλός ακούει την πρόταση που ενέκρινε.",
  },
  {
    id: "L16", from: "nikos", to: "maria", event: "sign-final",
    expect: { speak: false, announce: true },
    why: "Νοηματική → η μη ομιλούσα διαβάζει την πρόταση.",
  },
  {
    id: "L17", from: "nikos", to: "dimitris", event: "sign-final", colocated: true,
    expect: { speak: true, announce: false },
    why: "Στο ίδιο τραπέζι τα νοήματα ΔΕΝ ακούγονται: η πρόταση εκφωνείται (αντίθετα με το L9).",
  },
  {
    id: "L18", from: "nikos", to: "dimitris", event: "sign-partial",
    expect: { show: true, speak: false, announce: false },
    why: "Νοήματα σε εξέλιξη: μόνο οπτικά, ποτέ TTS ή aria-live.",
  },
];
