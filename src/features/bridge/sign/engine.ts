/**
 * Αναγνώριση νοημάτων: ΚΑΘΑΡΕΣ συναρτήσεις (χωρίς browser), ώστε να ελέγχονται αυτόματα.
 * Ιδιοκτησία: branch `ai-bridge`. Σχεδιασμός: docs/communication-contract.md §3.7.
 *
 *  1. Κάθε frame: τα 21 σημεία κάθε χεριού (MediaPipe) → χαρακτηριστικά ανεξάρτητα από μέγεθος/θέση
 *     του χεριού, συν τη θέση του καρπού στο κάδρο (πολλά νοήματα διαφέρουν στο ΠΟΥ γίνονται).
 *  2. Τμηματοποίηση: ένα νόημα = όσο φαίνονται τα χέρια («κατέβασε τα χέρια ανάμεσα στα νοήματα»).
 *  3. Αναγνώριση: ομοιότητα (κοντινότερος γείτονας) με τα δείγματα του λεξιλογίου, πάνω σε ακολουθία
 *     σταθερού μήκους. Κάτω από ένα όριο: «δεν αναγνωρίστηκε». Ποτέ μάντεμα.
 *
 * Το βίντεο δεν φεύγει από τη συσκευή (Ι12): εδώ φτάνουν μόνο αριθμοί, και έξω φεύγουν μόνο λέξεις.
 */

/** Ένα σημείο του χεριού, κανονικοποιημένο στο κάδρο (0–1), όπως το δίνει το MediaPipe. */
export interface Point {
  x: number;
  y: number;
  z: number;
}

/** Τα χέρια ενός frame. `handedness` όπως το δίνει το MediaPipe ("Left" | "Right"). */
export interface HandFrame {
  hands: { handedness: string; points: Point[] }[];
}

const POINTS = 21;
const PER_HAND = POINTS * 3 + 3; // σχήμα (63) + θέση καρπού (2) + «υπάρχει» (1)
export const FRAME_SIZE = PER_HAND * 2;
/** Κάθε νόημα «τεντώνεται» σε τόσα frames, ώστε να συγκρίνονται νοήματα διαφορετικής ταχύτητας. */
export const SEQUENCE_LENGTH = 12;

/** Ένα χέρι → διάνυσμα: σχήμα (σχετικά με τον καρπό, κλιμακωμένο) + θέση καρπού + σημαία ύπαρξης. */
function handVector(points: Point[]): number[] {
  const wrist = points[0];
  let scale = 0;
  for (const p of points) scale = Math.max(scale, Math.hypot(p.x - wrist.x, p.y - wrist.y, p.z - wrist.z));
  scale = scale || 1;
  const out: number[] = [];
  for (const p of points) out.push((p.x - wrist.x) / scale, (p.y - wrist.y) / scale, (p.z - wrist.z) / scale);
  // Η θέση στο κάδρο μετράει λιγότερο από το σχήμα (×0.5): ο ίδιος άνθρωπος δεν κάθεται πάντα στο ίδιο σημείο.
  out.push((wrist.x - 0.5) * 0.5, (wrist.y - 0.5) * 0.5, 1);
  return out;
}

/** Ένα frame → σταθερό διάνυσμα: θέση 0 = δεξί χέρι, θέση 1 = αριστερό (κενό = μηδενικά). */
export function frameVector(frame: HandFrame): number[] {
  const slots: (number[] | null)[] = [null, null];
  for (const hand of frame.hands) {
    if (hand.points.length !== POINTS) continue;
    const slot = hand.handedness === "Left" ? 1 : 0;
    if (!slots[slot]) slots[slot] = handVector(hand.points);
    else if (!slots[1 - slot]) slots[1 - slot] = handVector(hand.points);
  }
  return [...(slots[0] ?? new Array(PER_HAND).fill(0)), ...(slots[1] ?? new Array(PER_HAND).fill(0))];
}

/** Ακολουθία frames οποιουδήποτε μήκους → SEQUENCE_LENGTH frames (γραμμική παρεμβολή), σε ένα διάνυσμα. */
export function resample(frames: number[][], length = SEQUENCE_LENGTH): number[] {
  if (frames.length === 0) return new Array(length * FRAME_SIZE).fill(0);
  const out: number[] = [];
  for (let i = 0; i < length; i++) {
    const t = frames.length === 1 ? 0 : (i * (frames.length - 1)) / (length - 1);
    const a = Math.floor(t);
    const b = Math.min(a + 1, frames.length - 1);
    const w = t - a;
    for (let k = 0; k < FRAME_SIZE; k++) out.push(frames[a][k] * (1 - w) + frames[b][k] * w);
  }
  return out;
}

/** Μέση απόσταση ανά frame (ανεξάρτητη από το SEQUENCE_LENGTH). */
export function distance(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sum += d * d;
  }
  return Math.sqrt(sum / SEQUENCE_LENGTH);
}

// ─────────────────────────────────────────────────────────────
// Λεξιλόγιο και αναγνώριση
// ─────────────────────────────────────────────────────────────

export interface SignEntry {
  /** Το νόημα (gloss), με κεφαλαία, π.χ. "ΚΑΦΕ". */
  gloss: string;
  /** Δείγματα: το καθένα ήδη `resample`-αρισμένο. */
  samples: number[][];
}

export type Recognition =
  | { status: "recognized"; gloss: string; distance: number }
  | { status: "unknown"; best?: string; distance?: number };

/** Πάνω από αυτή την απόσταση, κανένα νόημα δεν θεωρείται ίδιο. Ρυθμίζεται από το λεξιλόγιο (calibrate). */
export const DEFAULT_THRESHOLD = 0.9;

/**
 * Όριο από τα ίδια τα δείγματα: πόσο μοιάζουν τα δείγματα του ΙΔΙΟΥ νοήματος μεταξύ τους (×1,8),
 * μέσα σε λογικά όρια. Με ένα δείγμα ανά νόημα: το προεπιλεγμένο όριο.
 */
export function calibrate(vocabulary: SignEntry[]): number {
  const within: number[] = [];
  for (const entry of vocabulary) {
    for (let i = 0; i < entry.samples.length; i++) {
      for (let j = i + 1; j < entry.samples.length; j++) within.push(distance(entry.samples[i], entry.samples[j]));
    }
  }
  if (within.length === 0) return DEFAULT_THRESHOLD;
  within.sort((a, b) => a - b);
  const median = within[Math.floor(within.length / 2)];
  return Math.min(Math.max(median * 1.8, 0.35), 1.5);
}

/**
 * Κοντινότερος γείτονας. Για κάθε νόημα μετράει το κοντινότερο δείγμα του.
 * Αναγνωρίζεται μόνο αν είναι κάτω από το όριο ΚΑΙ ξεχωρίζει από το δεύτερο καλύτερο νόημα.
 */
export function recognize(sequence: number[], vocabulary: SignEntry[], threshold = calibrate(vocabulary)): Recognition {
  const scored = vocabulary
    .filter((e) => e.samples.length > 0)
    .map((e) => ({ gloss: e.gloss, d: Math.min(...e.samples.map((s) => distance(sequence, s))) }))
    .sort((a, b) => a.d - b.d);
  const [best, second] = scored;
  if (!best) return { status: "unknown" };
  const distinct = !second || second.d - best.d > 0.08 || second.d > best.d * 1.15;
  if (best.d <= threshold && distinct) return { status: "recognized", gloss: best.gloss, distance: best.d };
  return { status: "unknown", best: best.gloss, distance: best.d };
}

// ─────────────────────────────────────────────────────────────
// Τμηματοποίηση: ένα νόημα = όσο φαίνονται τα χέρια
// ─────────────────────────────────────────────────────────────

export interface SegmenterOptions {
  /** Πόση ώρα χωρίς χέρια κλείνει ένα νόημα (ms). */
  gapMs?: number;
  /** Νόημα πιο σύντομο από αυτό αγνοείται (τυχαία κίνηση). */
  minMs?: number;
  /** Νόημα πιο μεγάλο από αυτό κόβεται (π.χ. ξέχασε τα χέρια ψηλά). */
  maxMs?: number;
}

export class Segmenter {
  private frames: number[][] = [];
  private startedAt: number | null = null;
  private lastSeen = 0;
  private readonly gapMs: number;
  private readonly minMs: number;
  private readonly maxMs: number;

  constructor(options: SegmenterOptions = {}) {
    this.gapMs = options.gapMs ?? 350;
    this.minMs = options.minMs ?? 250;
    this.maxMs = options.maxMs ?? 3000;
  }

  /** Πόση ώρα «κρατάει» το τρέχον νόημα (για ένδειξη στο UI). */
  get active(): boolean {
    return this.startedAt !== null;
  }

  /**
   * Ένα frame. Επιστρέφει την ακολουθία ενός ολοκληρωμένου νοήματος (resampled) ή `null`.
   * `frame` = null όταν δεν φαίνεται κανένα χέρι.
   */
  push(frame: HandFrame | null, now: number): number[] | null {
    const hasHands = Boolean(frame && frame.hands.length > 0);
    if (hasHands && frame) {
      if (this.startedAt === null) this.startedAt = now;
      this.lastSeen = now;
      this.frames.push(frameVector(frame));
      if (now - this.startedAt >= this.maxMs) return this.close(now);
      return null;
    }
    if (this.startedAt !== null && now - this.lastSeen >= this.gapMs) return this.close(now);
    return null;
  }

  reset(): void {
    this.frames = [];
    this.startedAt = null;
  }

  private close(now: number): number[] | null {
    const duration = this.lastSeen - (this.startedAt ?? now);
    const frames = this.frames;
    this.reset();
    if (duration < this.minMs || frames.length < 3) return null;
    return resample(frames);
  }
}

// ─────────────────────────────────────────────────────────────
// Νοήματα → πρόταση, χωρίς AI (fallback του /api/ai/sign)
// ─────────────────────────────────────────────────────────────

const WORDS: Record<string, string> = {
  ΓΕΙΑ: "γεια",
  ΕΓΩ: "εγώ",
  ΕΣΥ: "εσύ",
  ΕΜΕΙΣ: "εμείς",
  ΘΕΛΩ: "θέλω",
  ΑΡΕΣΕΙ: "μου αρέσει",
  ΚΑΦΕ: "καφέ",
  ΒΟΛΤΑ: "βόλτα",
  ΜΟΥΣΙΚΗ: "μουσική",
  ΣΗΜΕΡΑ: "σήμερα",
  ΑΥΡΙΟ: "αύριο",
  ΣΑΒΒΑΤΟ: "Σάββατο",
  ΠΟΥ: "πού",
  ΠΟΤΕ: "πότε",
  ΜΑΖΙ: "μαζί",
  ΩΡΑΙΟ: "ωραίο",
  ΧΑΡΑ: "χαρά",
  ΕΥΧΑΡΙΣΤΩ: "ευχαριστώ",
  ΝΑΙ: "ναι",
  ΟΧΙ: "όχι",
};

/** «ΕΓΩ ΘΕΛΩ ΚΑΦΕ» → «Εγώ θέλω καφέ.» Απλό και πιστό: δεν προσθέτει τίποτα. */
export function glossToSentence(gloss: string[]): string {
  const words = gloss.map((g) => WORDS[g] ?? g.toLocaleLowerCase("el").replace(/-/g, " ")).join(" ").trim();
  if (!words) return "";
  const sentence = words.charAt(0).toLocaleUpperCase("el") + words.slice(1);
  return /[.!;?]$/.test(sentence) ? sentence : `${sentence}.`;
}

/** Προτεινόμενα νοήματα για το πρώτο λεξιλόγιο (η ομάδα μπορεί να προσθέσει όποιο θέλει). */
export const SUGGESTED_GLOSSES = Object.keys(WORDS);
