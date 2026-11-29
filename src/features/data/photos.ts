/**
 * Φωτογραφίες προφίλ (έως 4). Ιδιοκτησία: branch `backend`. Βάση: supabase/migrations/*_profile_photos.sql
 *  - Private bucket, signed URL κατά την ανάγνωση.
 *  - Κάθε φωτογραφία έχει περιγραφή (alt) που ΕΓΚΡΙΝΕΙ ο κάτοχος: μπορεί να αποκαλύπτει αναπηρία ή βοήθημα.
 *  - «Μόνο μετά το match»: την επιβάλλει η βάση (can_see_photos), όχι μόνο το UI.
 *  - `aiGenerated`: εικόνα AI (π.χ. demo προφίλ), για να το λέμε τίμια.
 */

export const MAX_PHOTOS = 4;
export type PhotoPosition = 1 | 2 | 3 | 4;

export interface ProfilePhoto {
  id: string;
  userId: string;
  position: PhotoPosition;
  /** Έτοιμο για <img> (signed URL ή data URL στο mock). */
  url: string;
  /** Περιγραφή για screen readers, εγκεκριμένη από τον κάτοχο ("" = διακοσμητική). */
  alt: string;
  aiGenerated: boolean;
}

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

export function checkPhoto(image: Blob, alt: string): void {
  if (!(PHOTO_TYPES as readonly string[]).includes(image.type)) {
    throw new Error("Η φωτογραφία πρέπει να είναι JPG, PNG ή WebP. Διάλεξε άλλο αρχείο.");
  }
  if (image.size > PHOTO_MAX_BYTES) {
    throw new Error("Η φωτογραφία είναι μεγαλύτερη από 5 MB. Διάλεξε μικρότερη.");
  }
  if (alt.length > 300) throw new Error("Η περιγραφή είναι πάνω από 300 χαρακτήρες. Κάνε τη πιο σύντομη.");
}
