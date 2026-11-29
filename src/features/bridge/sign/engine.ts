/**
 * Αναγνώριση νοημάτων: ΚΑΘΑΡΕΣ συναρτήσεις (χωρίς browser), ώστε να ελέγχονται αυτόματα.
 * Ιδιοκτησία: branch `ai-bridge`. Σχεδιασμός: docs/communication-contract.md §3.7.
 *
 *  1. Κάθε frame: τα 21 σημεία κάθε χεριού (MediaPipe) → χαρακτηριστικά ανεξάρτητα από μέγεθος/θέση
 *     του χεριού, συν τη θέση του καρπού στο κάδρο (πολλά νοήματα διαφέρουν στο ΠΟΥ γίνονται).
 *  2. Τμηματοποίηση: ένα νόημα τελειώνει όταν τα χέρια κατέβουν (στο κάτω μέρος του κάδρου ή έξω από αυτό)
 *     ή μείνουν ακίνητα ~0,5 s. Δεν χρειάζεται να φύγουν από το κάδρο.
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
/**
 * Έκδοση των χαρακτηριστικών. Αλλάζει όταν αλλάζει ο τρόπος που γίνονται αριθμοί τα χέρια:
 * τα παλιά δείγματα δεν συγκρίνονται με τα νέα, οπότε το λεξιλόγιο ξεκινά από την αρχή (vocabulary.ts).
 * v2 (29/11): χέρια με σειρά θέσης (όχι ετικέτα), λιγότερο βάρος στο z, θέση ηρεμίας, DTW.
 */
export const FEATURE_VERSION = 2;
/** Καρπός κάτω από αυτή τη γραμμή (0 = πάνω, 1 = κάτω) = χέρι σε ηρεμία: δεν είναι μέρος νοήματος. */
export const REST_LINE = 0.82;
/** Το βάθος (z) του MediaPipe έχει θόρυβο: μετράει λιγότερο από το x/y. */
const Z_WEIGHT = 0.3;

/** Τα χέρια που κάνουν νόημα: όχι όσα είναι σε ηρεμία (κάτω μέρος του κάδρου) ή ελλιπή. */
export function activeHands(frame: HandFrame | null): HandFrame["hands"] {
  if (!frame) return [];
  return frame.hands.filter((h) => h.points.length === POINTS && h.points[0].y < REST_LINE);
}

/** Ένα χέρι → διάνυσμα: σχήμα (σχετικά με τον καρπό, κλιμακωμένο) + θέση καρπού + σημαία ύπαρξης. */
function handVector(points: Point[]): number[] {
  const wrist = points[0];
  let scale = 0;
  for (const p of points) scale = Math.max(scale, Math.hypot(p.x - wrist.x, p.y - wrist.y));
  scale = scale || 1;
  const out: number[] = [];
  for (const p of points) {
    out.push((p.x - wrist.x) / scale, (p.y - wrist.y) / scale, ((p.z - wrist.z) / scale) * Z_WEIGHT);
  }
  // Η θέση στο κάδρο μετράει λιγότερο από το σχήμα (×0.5): ο ίδιος άνθρωπος δεν κάθεται πάντα στο ίδιο σημείο.
  out.push((wrist.x - 0.5) * 0.5, (wrist.y - 0.5) * 0.5, 1);
  return out;
}

/**
 * Ένα frame → σταθερό διάνυσμα δύο θέσεων.
 * ΔΕΝ εμπιστευόμαστε την ετικέτα «Left/Right» του MediaPipe: αλλάζει συχνά από frame σε frame και τότε
 * το ίδιο χέρι «πηδάει» θέση. Αντί γι' αυτό: ένα χέρι → θέση 0 (το χέρι που κάνει το νόημα)·
 * δύο χέρια → με σειρά από αριστερά προς δεξιά στην εικόνα.
 */
export function frameVector(frame: HandFrame): number[] {
  const hands = activeHands(frame)
    .slice(0, 2)
    .sort((a, b) => a.points[0].x - b.points[0].x);
  const empty = () => new Array(PER_HAND).fill(0);
  return [...(hands[0] ? handVector(hands[0].points) : empty()), ...(hands[1] ? handVector(hands[1].points) : empty())];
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

function frameDistance(a: number[], b: number[], i: number, j: number): number {
  let sum = 0;
  const ai = i * FRAME_SIZE;
  const bj = j * FRAME_SIZE;
  for (let k = 0; k < FRAME_SIZE; k++) {
    const d = a[ai + k] - b[bj + k];
    sum += d * d;
  }
  return Math.sqrt(sum);
}

/** Πόσα frames μπροστά/πίσω επιτρέπεται να «γλιστρήσει» η σύγκριση (DTW, ζώνη Sakoe-Chiba). */
const WARP = 2;

/**
 * Απόσταση δύο νοημάτων με DTW: συγκρίνει τις κινήσεις επιτρέποντας μικρές διαφορές στον ρυθμό
 * (π.χ. το ίδιο νόημα με πιο αργό ξεκίνημα). Μέση απόσταση ανά βήμα της αντιστοίχισης.
 */
export function distance(a: number[], b: number[]): number {
  const n = SEQUENCE_LENGTH;
  const cost: number[][] = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(Infinity));
  const steps: number[][] = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  cost[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(1, i - WARP); j <= Math.min(n, i + WARP); j++) {
      const options: [number, number][] = [
        [cost[i - 1][j - 1], steps[i - 1][j - 1]],
        [cost[i - 1][j], steps[i - 1][j]],
        [cost[i][j - 1], steps[i][j - 1]],
      ];
      let best = options[0];
      for (const o of options) if (o[0] < best[0]) best = o;
      cost[i][j] = best[0] + frameDistance(a, b, i - 1, j - 1);
      steps[i][j] = best[1] + 1;
    }
  }
  return cost[n][n] / (steps[n][n] || 1);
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
 * Όριο από τα ίδια τα δείγματα:
 *  - πάνω: η ΜΕΓΙΣΤΗ απόσταση ανάμεσα σε δείγματα του ίδιου νοήματος ×1,6 (ένα νέο δείγμα διαφέρει
 *    όσο διαφέρουν και τα δείγματα μεταξύ τους· η διάμεσος έβγαζε όριο μέσα στη ζώνη των ΣΩΣΤΩΝ νοημάτων),
 *  - αλλά πάντα κάτω από το 60% της μικρότερης απόστασης ανάμεσα σε ΔΙΑΦΟΡΕΤΙΚΑ νοήματα (να μην τα μπερδεύει).
 * Μετρήσεις σε συνθετικά χέρια (29/11): ίδιο νόημα ≤ 0,73 · άγνωστο ≥ 1,54 · διαφορετικά ≥ 1,93 → όριο ≈ 1,07.
 * Με ένα δείγμα ανά νόημα: το προεπιλεγμένο όριο (πάλι κάτω από το 60% των διαφορετικών).
 */
export function calibrate(vocabulary: SignEntry[]): number {
  let maxWithin = 0;
  let minBetween = Infinity;
  const entries = vocabulary.filter((e) => e.samples.length > 0);
  for (const entry of entries) {
    for (let i = 0; i < entry.samples.length; i++) {
      for (let j = i + 1; j < entry.samples.length; j++) {
        maxWithin = Math.max(maxWithin, distance(entry.samples[i], entry.samples[j]));
      }
    }
  }
  for (let a = 0; a < entries.length; a++) {
    for (let b = a + 1; b < entries.length; b++) {
      for (const s of entries[a].samples) for (const t of entries[b].samples) minBetween = Math.min(minBetween, distance(s, t));
    }
  }
  const fromWithin = maxWithin > 0 ? maxWithin * 1.6 : DEFAULT_THRESHOLD;
  const cap = Number.isFinite(minBetween) ? minBetween * 0.6 : Infinity;
  return Math.min(Math.max(Math.min(fromWithin, cap), 0.35), 1.5);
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
  /** Πόση ώρα χωρίς χέρια (ή με χέρια σε ηρεμία) κλείνει ένα νόημα (ms). */
  gapMs?: number;
  /** Πόση ώρα ακίνητα χέρια κλείνει ένα νόημα (ms): τα χέρια ΔΕΝ χρειάζεται να φύγουν από το κάδρο. */
  stillMs?: number;
  /** Νόημα πιο σύντομο από αυτό αγνοείται (τυχαία κίνηση). */
  minMs?: number;
  /** Νόημα πιο μεγάλο από αυτό κόβεται (π.χ. ξέχασε τα χέρια ψηλά). */
  maxMs?: number;
}

/** Μέση κίνηση καρπού ανά frame κάτω από αυτό = «ακίνητα» (σε κλάσμα του πλάτους του κάδρου). */
const STILL_MOTION = 0.004;
/** Για να ξεκινήσει νέο νόημα μετά από ακινησία, χρειάζεται τόση κίνηση. */
const START_MOTION = 0.008;
/** Από ένα «κράτημα» στο τέλος του νοήματος κρατάμε τόσα frames (~200 ms). */
const HOLD_FRAMES = 6;
const HOLD_MS = 200;

export class Segmenter {
  private frames: number[][] = [];
  private startedAt: number | null = null;
  private lastSeen = 0;
  private stillSince: number | null = null;
  /** Πόσα frames είχε το νόημα όταν ξεκίνησε η ακινησία (για να κοπεί το «κράτημα» στο τέλος). */
  private stillFrom = 0;
  private motion = 0;
  private lastWrists: Point[] = [];
  /** Μετά από νόημα που έκλεισε λόγω ακινησίας: περιμένουμε κίνηση πριν ξεκινήσει το επόμενο. */
  private waitForMotion = false;
  private readonly gapMs: number;
  private readonly stillMs: number;
  private readonly minMs: number;
  private readonly maxMs: number;

  constructor(options: SegmenterOptions = {}) {
    this.gapMs = options.gapMs ?? 350;
    this.stillMs = options.stillMs ?? 500;
    this.minMs = options.minMs ?? 250;
    this.maxMs = options.maxMs ?? 3000;
  }

  /** Κίνηση των καρπών από το προηγούμενο frame (κινητός μέσος όρος). */
  private track(hands: HandFrame["hands"]): void {
    const wrists = hands.map((h) => h.points[0]).sort((a, b) => a.x - b.x);
    let step = 0;
    if (wrists.length > 0 && wrists.length === this.lastWrists.length) {
      for (let i = 0; i < wrists.length; i++) {
        step += Math.hypot(wrists[i].x - this.lastWrists[i].x, wrists[i].y - this.lastWrists[i].y);
      }
      step /= wrists.length;
    } else if (wrists.length > 0) {
      step = START_MOTION; // μόλις εμφανίστηκε χέρι: μετράει ως κίνηση
    }
    this.motion = this.motion * 0.6 + step * 0.4;
    this.lastWrists = wrists;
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
    const hands = activeHands(frame);
    this.track(hands);

    if (hands.length === 0) {
      this.waitForMotion = false; // τα χέρια κατέβηκαν: το επόμενο νόημα ξεκινά κανονικά
      this.stillSince = null;
      if (this.startedAt !== null && now - this.lastSeen >= this.gapMs) return this.close(now);
      return null;
    }

    // Χέρια ψηλά αλλά ακίνητα μετά από νόημα: δεν ξεκινάμε νέο μέχρι να κινηθούν.
    if (this.startedAt === null && this.waitForMotion && this.motion < START_MOTION) return null;
    this.waitForMotion = false;

    if (this.startedAt === null) this.startedAt = now;
    this.lastSeen = now;
    this.frames.push(frameVector({ hands }));

    // Ακινησία: το νόημα τελείωσε (κρατήθηκε), χωρίς να χρειάζεται να κατέβουν τα χέρια.
    if (this.motion < STILL_MOTION) {
      if (this.stillSince === null) {
        this.stillSince = now;
        this.stillFrom = this.frames.length;
      }
      if (now - this.stillSince >= this.stillMs && now - this.startedAt >= this.minMs + this.stillMs) {
        this.waitForMotion = true;
        // Από την ακινησία κρατάμε λίγα frames (το σχήμα που κρατήθηκε), όχι όλη την αναμονή.
        this.frames = this.frames.slice(0, this.stillFrom + HOLD_FRAMES);
        return this.close(this.lastSeen - this.stillMs + HOLD_MS);
      }
    } else {
      this.stillSince = null;
    }

    if (now - this.startedAt >= this.maxMs) {
      this.waitForMotion = true;
      return this.close(now);
    }
    return null;
  }

  reset(): void {
    this.frames = [];
    this.startedAt = null;
    this.stillSince = null;
  }

  private close(now: number): number[] | null {
    const duration = this.lastSeen - (this.startedAt ?? now);
    const frames = this.frames;
    this.reset();
    if (duration < this.minMs || frames.length < 3) return null;
    return resample(frames);
  }
}

/**
 * Δείγματα από μια εγγραφή με χρόνο (π.χ. 8 δευτερόλεπτα όπου ο χρήστης κάνει το νόημα ξανά και ξανά).
 * Κάθε επανάληψη (χέρια κάτω ή ακίνητα ανάμεσα) γίνεται ένα δείγμα. Αν δεν υπάρχει καμία παύση,
 * όλη η κίνηση γίνεται ένα δείγμα. Έως `max` δείγματα (τα πιο μεγάλα σε διάρκεια).
 */
export function extractSamples(frames: { frame: HandFrame | null; now: number }[], max = 6): number[][] {
  const segmenter = new Segmenter();
  const samples: number[][] = [];
  for (const { frame, now } of frames) {
    const s = segmenter.push(frame, now);
    if (s) samples.push(s);
  }
  // Κλείσιμο του τελευταίου, αν η εγγραφή σταμάτησε με τα χέρια ψηλά.
  const last = frames[frames.length - 1]?.now ?? 0;
  const tail = segmenter.push(null, last + 10_000);
  if (tail) samples.push(tail);
  if (samples.length > 0) return samples.slice(0, max);

  const active = frames.filter((f) => activeHands(f.frame).length > 0);
  if (active.length < 3 || active[active.length - 1].now - active[0].now < 250) return [];
  return [resample(active.map((f) => frameVector(f.frame as HandFrame)))];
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
