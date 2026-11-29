/**
 * «Έρωτας · 18+»: αμοιβαία κοινοποίηση ορίων και sex chat. Ιδιοκτησία: branch `backend`.
 * Βάση: supabase/migrations/*_intimacy.sql (οι κανόνες επιβάλλονται ΕΚΕΙ, όχι μόνο στο UI):
 *  - ενεργό μόνο με match, 18+, χωρίς αποκλεισμό, και ρητή συναίνεση ΚΑΙ των δύο·
 *  - δεν λέμε αν ο άλλος έχει ήδη πει «θέλω» (όχι πίεση)·
 *  - ανάκληση = η πρόσβαση κόβεται αμέσως και τα μηνύματα του sex chat σβήνονται για πάντα.
 * Δεδομένα σεξουαλικής ζωής/υγείας (GDPR άρθρο 9). Ποτέ σε logs, ποτέ σε LLM.
 */

export type ZoneKind = "numb" | "pain" | "like" | "noTouch";
/** Περιοχή σώματος → τι σημαίνει (βλ. BodyMap του UI kit). */
export type Boundaries = Record<string, ZoneKind>;

export interface IntimacyState {
  /** Έχω πει «θέλω» σε αυτό το άτομο. */
  iConsented: boolean;
  /** Ενεργό: ισχύουν όλοι οι όροι (και ο άλλος έχει πει «θέλω»). */
  active: boolean;
  /** Μπορεί να ενεργοποιηθεί: υπάρχει match και είστε και οι δύο 18+. */
  eligible: boolean;
}

export interface IntimateMessage {
  id: string;
  conversationId: string;
  senderId: string;
  kind: "text" | "voice";
  text: string;
  createdAt: string;
}

export function checkIntimateText(text: string): void {
  if (!text.trim()) throw new Error("Το μήνυμα είναι κενό. Γράψε ή πες κάτι πριν το στείλεις.");
  if (text.length > 2000) throw new Error("Το μήνυμα είναι πάνω από 2000 χαρακτήρες. Κάνε το πιο σύντομο.");
}
