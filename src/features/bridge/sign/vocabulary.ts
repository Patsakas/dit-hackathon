/**
 * Το λεξιλόγιο νοημάτων: ΜΟΝΟ στη συσκευή (localStorage). Ιδιοκτησία: `ai-bridge`.
 * Δείγματα = αριθμοί (σημεία χεριών), όχι εικόνες ή βίντεο. Τίποτα στο backend (contract §3.7, Ι12).
 */

import { FEATURE_VERSION, type SignEntry } from "./engine";

/** Ανά έκδοση χαρακτηριστικών: τα δείγματα παλιάς έκδοσης δεν συγκρίνονται με τα νέα (engine.ts). */
const KEY = `unify-sign-vocab-v1-f${FEATURE_VERSION}`;

/** 3 δεκαδικά αρκούν, και το λεξιλόγιο χωράει άνετα στο localStorage. */
const round = (sample: number[]) => sample.map((v) => Math.round(v * 1000) / 1000);

export function loadVocabulary(): SignEntry[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as SignEntry[];
    return Array.isArray(parsed) ? parsed.filter((e) => typeof e.gloss === "string" && Array.isArray(e.samples)) : [];
  } catch {
    return [];
  }
}

export function saveVocabulary(vocabulary: SignEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(vocabulary));
  } catch {
    /* γεμάτο ή απενεργοποιημένο storage: το λεξιλόγιο κρατάει μέχρι να κλείσει η σελίδα */
  }
}

export function addSample(vocabulary: SignEntry[], gloss: string, sample: number[]): SignEntry[] {
  const g = gloss.trim().toLocaleUpperCase("el");
  const existing = vocabulary.find((e) => e.gloss === g);
  if (existing) return vocabulary.map((e) => (e.gloss === g ? { ...e, samples: [...e.samples, round(sample)] } : e));
  return [...vocabulary, { gloss: g, samples: [round(sample)] }];
}

export function removeGloss(vocabulary: SignEntry[], gloss: string): SignEntry[] {
  return vocabulary.filter((e) => e.gloss !== gloss);
}
