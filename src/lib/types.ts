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
// Απόδοση στον παραλήπτη (συμβόλαιο επικοινωνίας: docs/communication-contract.md)
// Τα παράγει το ai-bridge (`planDelivery`, `planLiveDelivery`) στη συσκευή του ΠΑΡΑΛΗΠΤΗ,
// από το ΔΙΚΟ του προφίλ. Το frontend απλώς τα εκτελεί.
// ─────────────────────────────────────────────────────────────

export interface DeliveryPlan {
  /** Να προσφερθεί εκφώνηση (κουμπί ▶ «Άκου»). */
  speak: boolean;
  /** Εκφώνηση αυτόματα μόλις φτάσει (σε ουρά, χωρίς επικάλυψη). */
  autoPlay: boolean;
  /** "original" = η αρχική ηχογράφηση του αποστολέα (`audioUrl`), "tts" = σύνθεση φωνής. */
  audioSource: "original" | "tts";
  /** Η φωνή του αποστολέα για TTS. `undefined` = η προεπιλεγμένη ουδέτερη φωνή. */
  voiceId?: string;
  /** Να εμφανιστεί (και) σε Εύκολη Ανάγνωση, με το πρωτότυπο ένα πάτημα μακριά. */
  easyRead: boolean;
  /** Το κείμενο είναι μεταγραφή φωνής (STT): ετικέτα «Μεταγραφή φωνής» (έξοδος AI). */
  isTranscript: boolean;
  /**
   * Ανακοίνωση στο `aria-live`. Είναι false όταν η εφαρμογή θα το εκφωνήσει ήδη αυτόματα,
   * για να μην ακουστεί δύο φορές (TTS + screen reader).
   */
  announce: boolean;
  /** Οπτική ειδοποίηση (αναλαμπή, banner) αντί για ηχητική. */
  visualAlert: boolean;
}

export interface LiveDeliveryPlan {
  /** Εμφάνιση στην οθόνη (υπότιτλος, κείμενο ή ένδειξη). */
  show: boolean;
  /** Ανακοίνωση στο `aria-live`. Μόνο τελικά κείμενα, ποτέ partial, και όχι αν εκφωνείται ήδη. */
  announce: boolean;
  /** Εκφώνηση αμέσως (στο live δεν υπάρχει κουμπί ▶) με τη φωνή του αποστολέα. Ποτέ για partial. */
  speak: boolean;
  voiceId?: string;
  /** Να εμφανιστεί και απλοποιημένη εκδοχή (μόνο στα τελικά). */
  easyRead: boolean;
  visualAlert: boolean;
}

export interface LiveDeliveryOptions {
  /**
   * true = «στο ίδιο τραπέζι»: οι δύο είναι στον ίδιο χώρο και ακούν ήδη ο ένας τη φωνή του άλλου,
   * οπότε η ομιλία ΔΕΝ ξαναεκφωνείται με TTS. false (default) = από απόσταση.
   */
  colocated?: boolean;
}

// ─────────────────────────────────────────────────────────────
// Live mode: πραγματικού χρόνου, δεν αποθηκεύεται
// ─────────────────────────────────────────────────────────────

export type LiveEvent =
  /**
   * Ομιλία → ζωντανοί υπότιτλοι (partial όσο μιλάει, final στο τέλος της φράσης).
   * Νοηματική (`via: "sign"`): partial = τα νοήματα που αναγνωρίστηκαν («ΕΓΩ · ΘΕΛΩ»),
   * final = η πρόταση που ενέκρινε ο χρήστης. Βλ. docs/communication-contract.md §3.7.
   */
  | {
      type: "caption";
      senderId: string;
      text: string;
      final: boolean;
      at: number;
      /** Πώς παράχθηκε. Default "voice". */
      via?: "voice" | "sign";
      /** Τα νοήματα (glosses) με κεφαλαία, μόνο για `via: "sign"`. */
      gloss?: string[];
    }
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
