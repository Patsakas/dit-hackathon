/**
 * Ποια χαρακτηριστικά ενός χώρου χρειάζεται κάθε ανάγκη. Ιδιοκτησία: branch `backend`.
 *
 * Η ΙΔΙΑ αντιστοίχιση υπάρχει και στη βάση (`public.place_fits_needs`, supabase/migrations),
 * για το `places_for_pair`. Αν αλλάξει εδώ, αλλάζει και εκεί.
 *
 * | Ανάγκη                      | Χρειάζεται                                                  |
 * |-----------------------------|-------------------------------------------------------------|
 * | mobility: wheelchair        | stepFreeEntrance + wideSpace + accessibleToilet             |
 * | mobility: limited           | stepFreeEntrance                                            |
 * | vision: blind               | tactileOrBraille                                            |
 * | hearing: deaf               | visualService                                               |
 * | hearing: hard_of_hearing    | quiet                                                       |
 * | speech: non_speaking        | visualService (παραγγελία χωρίς προφορικό λόγο)              |
 *
 * Ό,τι δεν είναι στον πίνακα (π.χ. dexterity, cognitive) δεν φιλτράρει χώρους, για να μην
 * κρύβουμε χώρους με βάση υποθέσεις. Αυτή είναι πρόταση: τη συμφωνεί η ομάδα.
 */

import type { AccessibilityNeeds, AccessiblePlace } from "@/lib/types";

export type PlaceFeature = keyof AccessiblePlace["features"];

export function requiredFeatures(needs: Partial<AccessibilityNeeds> | null | undefined): PlaceFeature[] {
  if (!needs) return [];
  const required = new Set<PlaceFeature>();
  if (needs.mobility === "wheelchair") {
    required.add("stepFreeEntrance").add("wideSpace").add("accessibleToilet");
  }
  if (needs.mobility === "limited") required.add("stepFreeEntrance");
  if (needs.vision === "blind") required.add("tactileOrBraille");
  if (needs.hearing === "deaf") required.add("visualService");
  if (needs.hearing === "hard_of_hearing") required.add("quiet");
  if (needs.speech === "non_speaking") required.add("visualService");
  return [...required];
}

export function placeFitsNeeds(place: AccessiblePlace, needs: Partial<AccessibilityNeeds> | null | undefined): boolean {
  return requiredFeatures(needs).every((feature) => place.features[feature]);
}
