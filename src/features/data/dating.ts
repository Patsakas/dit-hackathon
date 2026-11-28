/**
 * Γνωριμίες «πρώτα η κουβέντα». Ιδιοκτησία: branch `backend`.
 *
 *  - Ερωτήσεις προφίλ (έως 3 απαντήσεις), με κείμενο ή φωνή. Το κείμενο υπάρχει ΠΑΝΤΑ (μεταγραφή για τη φωνή).
 *  - Like σε συγκεκριμένη απάντηση (ή στο προφίλ), με προαιρετικό σχόλιο.
 *  - ΑΜΟΙΒΑΙΟ like = match → ανοίγει η συνομιλία, και τα σχόλια γίνονται τα πρώτα μηνύματα (περνούν από τη Γέφυρα).
 *  - Πρόθεση: φιλία / σχέση / οικειότητα. Η «οικειότητα» φαίνεται ΜΟΝΟ σε όσους την έχουν επιλέξει κι αυτοί.
 *  - Κανένα φίλτρο με βάση την αναπηρία. Κουμπιά, όχι swipe.
 *
 * Οι κωδικοί των ερωτήσεων πρέπει να είναι ίδιοι με το check της βάσης (supabase/migrations/*_dating.sql).
 */

import type { PublicProfile } from "@/lib/types";

export const PROMPTS = {
  saturday: "Το τέλειο Σάββατό μου…",
  together: "Θα ήθελα να κάνουμε μαζί…",
  laugh: "Γελάω πολύ με…",
  learn: "Κάτι που θέλω να μάθω…",
  place: "Το αγαπημένο μου μέρος στην πόλη…",
} as const;

export type PromptId = keyof typeof PROMPTS;
export const PROMPT_IDS = Object.keys(PROMPTS) as PromptId[];
export const MAX_ANSWERS = 3;

export type Intent = "friendship" | "relationship" | "intimacy";
export const INTENTS: { id: Intent; label: string; description: string }[] = [
  { id: "friendship", label: "Φιλία", description: "Παρέα για καφέ, βόλτες, κοινά ενδιαφέροντα." },
  { id: "relationship", label: "Σχέση", description: "Γνωριμία που μπορεί να γίνει σχέση." },
  {
    id: "intimacy",
    label: "Οικειότητα",
    description: "Φαίνεται ΜΟΝΟ σε όσους την έχουν επιλέξει κι αυτοί. Οι άλλοι δεν μαθαίνουν ότι την επέλεξες.",
  },
];

export interface PromptAnswer {
  id: string;
  userId: string;
  position: 1 | 2 | 3;
  promptId: PromptId;
  /** Πώς δόθηκε η απάντηση. Για "voice", το `text` είναι η μεταγραφή που επιβεβαίωσε ο χρήστης. */
  kind: "text" | "voice";
  /** ΠΑΝΤΑ υπάρχει. */
  text: string;
  /** Η αρχική ηχογράφηση, έτοιμη για αναπαραγωγή (signed URL). Χωρίς αυτήν, ο αναγνώστης ακούει TTS. */
  audioUrl?: string;
}

export interface NewPromptAnswer {
  position: 1 | 2 | 3;
  promptId: PromptId;
  kind: "text" | "voice";
  text: string;
  /** Η αναφορά από `uploadAnswerAudio` (μόνο για "voice"). */
  audioUrl?: string;
}

export interface DatingProfile {
  /** Για τους άλλους: χωρίς «οικειότητα», εκτός αν την έχουμε επιλέξει και οι δύο. */
  intents: Intent[];
  answers: PromptAnswer[];
}

export interface IncomingLike {
  from: PublicProfile;
  /** Η απάντηση που του/της άρεσε (αν έκανε like σε απάντηση). */
  answer?: { promptId: PromptId; text: string };
  comment?: string;
  createdAt: string;
}

export interface LikeState {
  iLiked: boolean;
  likedMe: Omit<IncomingLike, "from"> | null;
  /** Υπάρχει ήδη συνομιλία = έχετε κάνει match. */
  conversationId: string | null;
}

export interface LikeResult {
  matched: boolean;
  conversationId?: string;
}

export function checkAnswer(answer: NewPromptAnswer): void {
  if (!(answer.promptId in PROMPTS)) throw new Error("Διάλεξε μία από τις ερωτήσεις.");
  if (!answer.text.trim()) throw new Error("Γράψε ή πες την απάντησή σου πριν την αποθηκεύσεις.");
  if (answer.text.length > 300) throw new Error("Η απάντηση είναι πάνω από 300 χαρακτήρες. Κάνε τη πιο σύντομη.");
}

export function checkComment(comment: string | undefined): void {
  if (comment && comment.length > 500) throw new Error("Το σχόλιο είναι πάνω από 500 χαρακτήρες. Κάνε το πιο σύντομο.");
}
