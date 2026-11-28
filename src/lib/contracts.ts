/**
 * ΚΟΙΝΑ INTERFACES ΥΠΗΡΕΣΙΩΝ: το «συμβόλαιο» ανάμεσα στα branches.
 *
 *  - DataService   → υλοποιεί το branch `backend`   (src/features/data)
 *  - BridgeService → υλοποιεί το branch `ai-bridge` (src/features/bridge)
 *  - Το branch `frontend` τα ΚΑΤΑΝΑΛΩΝΕΙ μέσω `@/features/data` και `@/features/bridge`.
 *
 * Στο main υπάρχουν mock υλοποιήσεις που δουλεύουν, ώστε όλοι να ξεκινήσουν αμέσως.
 * Κανόνες αλλαγών: ίδιοι με το src/lib/types.ts (μόνο προσθήκες, με συμφωνία).
 */

import type {
  AccessibilityProfile,
  AccessiblePlace,
  Conversation,
  LiveEvent,
  LiveRoom,
  Message,
  NewMessage,
  PublicProfile,
  VoiceOption,
} from "./types";

export type Unsubscribe = () => void;

export interface DataService {
  // ── Ταυτότητα (demo login για το hackathon) ──
  listDemoAccounts(): Promise<PublicProfile[]>;
  signInAsDemo(userId: string): Promise<PublicProfile>;
  getCurrentUser(): Promise<PublicProfile | null>;
  signOut(): Promise<void>;

  // ── Προφίλ ──
  getProfile(userId: string): Promise<PublicProfile | null>;
  updateMyProfile(patch: Partial<Omit<PublicProfile, "id" | "verified">>): Promise<PublicProfile>;
  /** Μόνο του τρέχοντος χρήστη. Δεν υπάρχει (σκόπιμα) τρόπος να διαβάσεις το profile άλλου. */
  getMyAccessibilityProfile(): Promise<AccessibilityProfile | null>;
  saveMyAccessibilityProfile(profile: AccessibilityProfile): Promise<void>;

  // ── Ανακάλυψη ──
  /** Χρήστες με visibleInDiscover=true, εκτός από εμένα και όσους έχω μπλοκάρει. */
  listDiscover(): Promise<PublicProfile[]>;

  // ── Συνομιλίες ──
  listConversations(): Promise<Conversation[]>;
  getOrCreateConversation(otherUserId: string): Promise<Conversation>;
  listMessages(conversationId: string): Promise<Message[]>;
  sendMessage(input: NewMessage): Promise<Message>;
  /**
   * Ανεβάζει την αρχική ηχογράφηση ενός φωνητικού μηνύματος (από `ListenCallbacks.onAudio`)
   * και επιστρέφει αναφορά για το `NewMessage.audioUrl`. Την ακούνε ΜΟΝΟ τα μέλη της συνομιλίας.
   * Όταν διαβάζεις μηνύματα (`listMessages`, `subscribeToMessages`), το `audioUrl` είναι ΗΔΗ
   * έτοιμο για αναπαραγωγή (π.χ. signed URL). Αν το upload αποτύχει, το μήνυμα στέλνεται
   * χωρίς `audioUrl`: το κείμενο αρκεί. Βλ. docs/communication-contract.md §3.3
   */
  uploadVoiceNote(conversationId: string, audio: Blob): Promise<string>;
  /** Realtime: καλείται για κάθε ΝΕΟ μήνυμα (και δικό μου). */
  subscribeToMessages(conversationId: string, onMessage: (message: Message) => void): Unsubscribe;

  // ── Live mode (transport πραγματικού χρόνου, χωρίς αποθήκευση) ──
  /**
   * `onStatus` (προαιρετικό): "connected" όταν η σύνδεση είναι έτοιμη (και ξανά μετά από επανασύνδεση),
   * "lost" όταν χαθεί. Για το «Η ζωντανή σύνδεση χάθηκε» (docs/communication-contract.md §7).
   * Δεν καλείται μετά το `leave()`.
   */
  joinLiveRoom(
    roomId: string,
    onEvent: (event: LiveEvent) => void,
    onStatus?: (status: "connected" | "lost") => void,
  ): LiveRoom;

  // ── Ασφάλεια ──
  blockUser(userId: string): Promise<void>;
  reportUser(userId: string, reason: string): Promise<void>;

  // ── Χώροι (P2) ──
  listPlaces(): Promise<AccessiblePlace[]>;
}

export interface SpeakOptions {
  voiceId?: string;
  /** 0.5–2, default 1 */
  rate?: number;
}

export interface ListenCallbacks {
  /** Ενδιάμεσο κείμενο όσο μιλάει ο χρήστης (για ζωντανούς υπότιτλους). */
  onPartial?(text: string): void;
  /** Τελικό κείμενο μιας φράσης. */
  onFinal(text: string): void;
  onError?(error: Error): void;
  /** Καλείται όταν σταματήσει η ακρόαση (για οποιονδήποτε λόγο). */
  onEnd?(): void;
  /**
   * Η αρχική ηχογράφηση (μόνο με `recordAudio: true`), μία φορά, πριν από το `onEnd`.
   * Αν η υλοποίηση δεν υποστηρίζει ηχογράφηση, δεν καλείται ποτέ (το μήνυμα στέλνεται μόνο με κείμενο).
   */
  onAudio?(audio: Blob): void;
}

export interface ListenOptions {
  /** default "el-GR" */
  lang?: string;
  /** true = συνεχής ακρόαση (live mode), false = μία φράση (υπαγόρευση μηνύματος) */
  continuous?: boolean;
  /** Κράτα και την αρχική ηχογράφηση για φωνητικό μήνυμα (βλ. `onAudio`). Όχι στο live. */
  recordAudio?: boolean;
}

export interface ListenHandle {
  stop(): void;
}

export interface BridgeService {
  // ── Κείμενο → Ομιλία ──
  /** Επιστρέφει όταν τελειώσει η εκφώνηση. Αν αποτύχει, ΔΕΝ πετάει: το κείμενο μένει ορατό. */
  speak(text: string, options?: SpeakOptions): Promise<void>;
  stopSpeaking(): void;
  listVoices(): Promise<VoiceOption[]>;

  // ── Ομιλία → Κείμενο ──
  isListeningSupported(): boolean;
  listen(callbacks: ListenCallbacks, options?: ListenOptions): ListenHandle;

  // ── AI βοηθοί ──
  /** 3 σύντομες προτάσεις απάντησης. Ο χρήστης ΠΑΝΤΑ επιβεβαιώνει πριν σταλεί. */
  suggestReplies(history: Message[], myUserId: string): Promise<string[]>;
  /** Απλοποίηση σε Εύκολη Ανάγνωση χωρίς αλλαγή νοήματος. */
  simplify(text: string): Promise<string>;
  /** Περιγραφή εικόνας στα ελληνικά (alt text). */
  describeImage(imageUrl: string): Promise<string>;
}
