/**
 * Κοινότητα (σχέδιο «Γέφυρα», οθόνη 6): ομάδες και εκδηλώσεις. ΦΑΝΤΑΣΤΙΚΑ δεδομένα του demo:
 * δεν υπάρχει ακόμα πίνακας στη βάση. Το «Θα έρθω» μένει στη συσκευή (localStorage, ανά χρήστη).
 *
 * Κανόνες (docs/accessibility-rules.md §6): κάθε εκδήλωση λέει ΣΥΓΚΕΚΡΙΜΕΝΑ τι προσβασιμότητα έχει, ως
 * κείμενο, και τι δεν ξέρουμε. Ποτέ γενικό «ΑμεΑ friendly».
 */

export type EventFeature = "stepFree" | "sign" | "captions" | "quiet" | "toilet" | "guideDog";

export const EVENT_FEATURES: Record<EventFeature, string> = {
  stepFree: "Είσοδος χωρίς σκαλοπάτια",
  sign: "Διερμηνεία νοηματικής",
  captions: "Υπότιτλοι στην οθόνη",
  quiet: "Ήσυχη γωνιά",
  toilet: "Προσβάσιμη τουαλέτα",
  guideDog: "Φιλικό σε σκύλο-οδηγό",
};

export const GROUPS = ["Καφές & κουβέντα", "Queer κύκλος", "Μουσική", "Γονείς"] as const;
export type Group = (typeof GROUPS)[number];

export interface CommunityEvent {
  id: string;
  group: Group;
  title: string;
  when: string;
  where: string;
  features: EventFeature[];
  /** Τι δεν έχει ελεγχθεί ακόμα (αδιάσπαστη αλυσίδα). */
  unknown?: string;
  /** Περιγραφή της εικονογράφησης, για όσους δεν τη βλέπουν. */
  picture: string;
  going: number;
}

export const EVENTS: CommunityEvent[] = [
  {
    id: "ev-coffee",
    group: "Καφές & κουβέντα",
    title: "Βραδιά γνωριμίας",
    when: "Παρασκευή 19:00",
    where: "Καφέ «Ράμπα», Σεπόλια",
    features: ["stepFree", "sign", "captions"],
    unknown: "Η στάση του λεωφορείου μέχρι την είσοδο δεν έχει ελεγχθεί.",
    picture: "Παρέα φίλων γελάει σε υπαίθριο καφέ, μαζί χρήστης αμαξιδίου και άτομο με λευκό μπαστούνι.",
    going: 14,
  },
  {
    id: "ev-queer",
    group: "Queer κύκλος",
    title: "Κουβέντα και επιτραπέζια",
    when: "Σάββατο 18:00",
    where: "Καφέ «Ανοιχτή Πόρτα», Κολωνός",
    features: ["quiet", "stepFree", "sign"],
    picture: "Τέσσερα άτομα γύρω από ένα τραπέζι με επιτραπέζιο παιχνίδι.",
    going: 9,
  },
  {
    id: "ev-music",
    group: "Μουσική",
    title: "Live χωρίς εμπόδια",
    when: "Κυριακή 20:00",
    where: "Πολυχώρος «Ήχος», Περιστέρι",
    features: ["stepFree", "captions", "toilet", "guideDog"],
    unknown: "Η ένταση της μουσικής δεν έχει μετρηθεί.",
    picture: "Μικρή σκηνή με μουσικούς και οθόνη που δείχνει τους στίχους.",
    going: 27,
  },
  {
    id: "ev-parents",
    group: "Γονείς",
    title: "Πρωινό για γονείς",
    when: "Σάββατο 11:00",
    where: "Πάρκο Σεπολίων, καφέ του πάρκου",
    features: ["stepFree", "toilet", "quiet"],
    picture: "Γονείς με παιδιά σε τραπέζια κάτω από δέντρα.",
    going: 6,
  },
];

const KEY = "unify-community-going-v1";

export function loadGoing(userId: string): string[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string[]>;
    return all[userId] ?? [];
  } catch {
    return [];
  }
}

export function saveGoing(userId: string, ids: string[]): void {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string[]>;
    all[userId] = ids;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* χωρίς αποθήκευση: η επιλογή κρατάει μέχρι να κλείσει η σελίδα */
  }
}
