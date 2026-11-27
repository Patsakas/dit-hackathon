/**
 * ΚΟΙΝΟ ΣΥΜΒΟΛΑΙΟ ΔΕΔΟΜΕΝΩΝ: το χρησιμοποιούν και τα 3 branches.
 *
 * Κανόνες:
 *  - Μόνο ΠΡΟΣΘΗΚΕΣ (νέα optional πεδία). Ποτέ μετονομασία/διαγραφή χωρίς συμφωνία όλης της ομάδας.
 *  - Αν αλλάξει κάτι εδώ, ενημερώνεται όλη η ομάδα και γίνεται merge στο main ΑΜΕΣΩΣ.
 */

// ─────────────────────────────────────────────────────────────
// Δημόσιο προφίλ: ό,τι βλέπουν οι άλλοι χρήστες
// ─────────────────────────────────────────────────────────────

export interface PublicProfile {
  id: string;
  displayName: string;
  age: number;
  gender?: string;
  /** Μόνο περιοχή/γειτονιά (π.χ. "Σεπόλια"). ΠΟΤΕ συντεταγμένες ή απόσταση σε μέτρα. */
  area?: string;
  bio?: string;
  interests: string[];
  avatarUrl?: string;
  /** Περιγραφή της φωτογραφίας για screen readers (μπορεί να παραχθεί από AI). */
  avatarAlt?: string;
  /**
   * Πώς επικοινωνεί ο χρήστης, όχι η διάγνωσή του.
   * π.χ. "Ακούω τα μηνύματα · Απαντάω φωνητικά"
   */
  communicationSummary: string;
  /** Προαιρετικό, με δικά του λόγια. Ποτέ υποχρεωτικό. */
  disabilityNote?: string;
  /** Η «φωνή» με την οποία εκφωνούνται τα γραπτά μηνύματα αυτού του χρήστη (βλ. bridge). */
  voiceId?: string;
  /** Συναίνεση εμφάνισης στην Ανακάλυψη. */
  visibleInDiscover: boolean;
  /** Επαληθευμένος άνθρωπος (π.χ. μέσω gov.gr): για ασφάλεια, όχι για αναπηρία. */
  verified: boolean;
}

// ─────────────────────────────────────────────────────────────
// Accessibility profile: ΙΔΙΩΤΙΚΟ, το βλέπει μόνο ο ίδιος ο χρήστης.
// Δεν στέλνεται ποτέ σε άλλον client.
// ─────────────────────────────────────────────────────────────

export interface AccessibilityNeeds {
  vision: "none" | "low_vision" | "blind";
  hearing: "none" | "hard_of_hearing" | "deaf";
  speech: "none" | "limited" | "non_speaking";
  /** Μετακίνηση (σχετικό με χώρους/διαδρομές). */
  mobility: "none" | "limited" | "wheelchair";
  /** Χρήση χεριών (σχετικό με χειρισμό UI). */
  dexterity: "none" | "limited";
  cognitive: "none" | "easy_read";
}

export type ReceiveFormat = "text" | "audio" | "both";

export interface AccessibilityPreferences {
  /** Πώς στέλνω μηνύματα. */
  sendMode: "text" | "voice";
  /** Πώς θέλω να λαμβάνω όσα ΓΡΑΦΟΥΝ οι άλλοι. */
  receiveText: ReceiveFormat;
  /** Πώς θέλω να λαμβάνω όσα ΛΕΝΕ φωνητικά οι άλλοι. */
  receiveVoice: ReceiveFormat;
  /** Αυτόματη εκφώνηση εισερχόμενων. (Κλειστό αν ο χρήστης θέλει έλεγχο λόγω screen reader.) */
  autoPlayAudio: boolean;
  /** Απλοποιημένο κείμενο (Εύκολη Ανάγνωση). */
  easyRead: boolean;
  /** Προτάσεις απαντήσεων από AI. */
  smartReplies: boolean;
  textScale: 1 | 1.25 | 1.5 | 2;
  highContrast: boolean;
  reduceMotion: boolean;
  /** Μεγάλα κουμπιά / στόχοι αφής για κινητικές δυσκολίες. */
  largeTargets: boolean;
  /** Οπτικές ειδοποιήσεις αντί για ηχητικές. */
  visualAlerts: boolean;
}

export interface AccessibilityProfile {
  userId: string;
  needs: AccessibilityNeeds;
  prefs: AccessibilityPreferences;
}

// ─────────────────────────────────────────────────────────────
// Συνομιλίες & μηνύματα
// ─────────────────────────────────────────────────────────────

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  /** ISO 8601 */
  createdAt: string;
  /** Πώς το έστειλε ο αποστολέας. */
  kind: "text" | "voice";
  /** ΠΑΝΤΑ υπάρχει: το κείμενο ή η μεταγραφή της φωνής. Ποτέ μήνυμα μόνο-ήχος. */
  text: string;
  /** Προαιρετικά η αρχική ηχογράφηση (αν στάλθηκε φωνητικά). */
  audioUrl?: string;
  imageUrl?: string;
  imageAlt?: string;
}

export type NewMessage = Pick<Message, "conversationId" | "kind" | "text"> &
  Partial<Pick<Message, "audioUrl" | "imageUrl" | "imageAlt">>;

export interface Conversation {
  id: string;
  memberIds: string[];
  lastMessage?: Message;
}

// ─────────────────────────────────────────────────────────────
// Live mode: πραγματικού χρόνου, δεν αποθηκεύεται
// ─────────────────────────────────────────────────────────────

export type LiveEvent =
  /** Ομιλία → ζωντανοί υπότιτλοι (partial όσο μιλάει, final στο τέλος της φράσης). */
  | { type: "caption"; senderId: string; text: string; final: boolean; at: number }
  /** Πληκτρολόγηση → εκφώνηση στον άλλον. */
  | { type: "typed"; senderId: string; text: string; at: number }
  /** «Η Μαρία γράφει…» */
  | { type: "typing"; senderId: string; at: number }
  | { type: "presence"; senderId: string; status: "joined" | "left"; at: number };

export interface LiveRoom {
  send(event: LiveEvent): void;
  leave(): void;
}

// ─────────────────────────────────────────────────────────────
// Προσβάσιμοι χώροι (P2)
// ─────────────────────────────────────────────────────────────

export interface AccessiblePlace {
  id: string;
  name: string;
  category: "cafe" | "restaurant" | "bar" | "cinema" | "culture" | "other";
  area: string;
  address: string;
  features: {
    stepFreeEntrance: boolean;
    accessibleToilet: boolean;
    wideSpace: boolean;
    tactileOrBraille: boolean;
    visualService: boolean;
    quiet: boolean;
  };
  /** Έχει ελεγχθεί από χρήστη/φορέα (όχι εικασία AI). */
  verified: boolean;
  notes?: string;
}

// ─────────────────────────────────────────────────────────────
// Φωνές εκφώνησης
// ─────────────────────────────────────────────────────────────

export interface VoiceOption {
  id: string;
  label: string;
  gender?: "female" | "male" | "neutral";
  provider: "browser" | "cloud";
}
