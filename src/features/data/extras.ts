/**
 * Λειτουργίες του backend που ΔΕΝ είναι (ακόμα) στο `DataService` (src/lib/contracts.ts).
 * Ιδιοκτησία: branch `backend`. Τις υλοποιούν και το Supabase και το mock.
 * Αν η ομάδα συμφωνήσει, μεταφέρονται αυτούσιες στο `DataService` (μόνο προσθήκες).
 */

import type { AccessiblePlace } from "@/lib/types";
import type { DatingProfile, IncomingLike, Intent, LikeResult, LikeState, NewPromptAnswer, PromptAnswer } from "./dating";

export interface DataExtras {
  /** Χώροι που ταιριάζουν ΚΑΙ σε εμένα ΚΑΙ σε κάποιον με τον οποίο έχω συνομιλία. Ποτέ οι ανάγκες του. */
  placesForPair(otherUserId: string): Promise<AccessiblePlace[]>;
  /** Headers για fetch προς τα δικά μας API routes (`getRequestUserId` στον server). */
  getAuthHeaders(): Promise<Record<string, string>>;
  /**
   * Ανεβάζει φωτογραφία προφίλ και επιστρέφει το URL της. ΔΕΝ την ορίζει ως avatar:
   * ο κάτοχος πρώτα εγκρίνει το alt (μπορεί να αποκαλύπτει αναπηρία ή βοήθημα) και μετά καλεί
   * `updateMyProfile({ avatarUrl, avatarAlt })`. Οι παλιές φωτογραφίες σβήνονται τότε.
   */
  uploadAvatar(image: Blob): Promise<string>;
  /**
   * Δικαίωμα διαγραφής (GDPR): σβήνει profile, accessibility profile, μηνύματα, ηχογραφήσεις, avatar
   * και αποσυνδέει. Μη αναστρέψιμο: το UI ζητά πρώτα επιβεβαίωση που λέει ακριβώς τι θα σβηστεί.
   */
  deleteMyAccount(): Promise<void>;
  /** «Ανέφερε πρόβλημα στον χώρο» (π.χ. χαλασμένος ανελκυστήρας). Τη βλέπει μόνο η ομάδα. */
  reportPlaceProblem(placeId: string, description: string): Promise<void>;

  // ── Γνωριμίες (βλ. dating.ts) ──
  /** Πρόθεση και απαντήσεις ενός ατόμου. Η «οικειότητα» μόνο αν την έχουμε επιλέξει και οι δύο. */
  getDatingProfile(userId: string): Promise<DatingProfile>;
  /** Οι δικές μου, όλες (και η «οικειότητα», αν την έχω επιλέξει). */
  getMyDatingProfile(): Promise<DatingProfile>;
  saveMyIntents(intents: Intent[]): Promise<void>;
  saveMyAnswer(answer: NewPromptAnswer): Promise<PromptAnswer>;
  deleteMyAnswer(position: 1 | 2 | 3): Promise<void>;
  /** Ανεβάζει την ηχογράφηση μιας απάντησης· επιστρέφει αναφορά για το `NewPromptAnswer.audioUrl`. */
  uploadAnswerAudio(audio: Blob): Promise<string>;
  /**
   * Like σε απάντηση (ή στο προφίλ, χωρίς `answerId`), με προαιρετικό σχόλιο.
   * Αν είναι αμοιβαίο → match: ανοίγει η συνομιλία και τα σχόλια γίνονται τα πρώτα μηνύματα.
   */
  sendLike(toUserId: string, options?: { answerId?: string; comment?: string }): Promise<LikeResult>;
  getLikeState(userId: string): Promise<LikeState>;
  /** «Σου έκαναν like»: όσα δεν έγιναν ακόμα match. */
  listLikesForMe(): Promise<IncomingLike[]>;
}

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** Ίδιοι κανόνες με το bucket `avatars`. Μήνυμα: τι πήγε στραβά + πώς διορθώνεται. */
export function checkAvatar(image: Blob): void {
  if (!(AVATAR_TYPES as readonly string[]).includes(image.type)) {
    throw new Error("Η φωτογραφία πρέπει να είναι JPG, PNG ή WebP. Διάλεξε άλλο αρχείο.");
  }
  if (image.size > AVATAR_MAX_BYTES) {
    throw new Error("Η φωτογραφία είναι μεγαλύτερη από 2 MB. Διάλεξε μικρότερη ή κάνε περικοπή.");
  }
}

export function checkPlaceReport(description: string): void {
  if (!description.trim()) throw new Error("Γράψε τι πρόβλημα βρήκες για να στείλεις την αναφορά.");
  if (description.length > 1000) throw new Error("Η αναφορά είναι πάνω από 1000 χαρακτήρες. Κάνε τη πιο σύντομη.");
}
