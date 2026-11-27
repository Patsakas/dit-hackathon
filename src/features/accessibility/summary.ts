/**
 * Το δημόσιο «πώς επικοινωνώ» (PublicProfile.communicationSummary), από τις προτιμήσεις.
 * Ιδιοκτησία: branch `frontend`.
 *
 * Περιγράφει ΤΡΟΠΟ επικοινωνίας, ποτέ διάγνωση. Ο χρήστης το βλέπει πριν δημοσιευτεί.
 */

import type { AccessibilityPreferences, ReceiveFormat } from "@/lib/types";

const RECEIVE: Record<ReceiveFormat, string> = {
  text: "Διαβάζω τα μηνύματα",
  audio: "Ακούω τα μηνύματα",
  both: "Διαβάζω ή ακούω τα μηνύματα",
};

export function communicationSummaryFor(prefs: AccessibilityPreferences): string {
  const receive = RECEIVE[prefs.receiveText];
  const send = prefs.sendMode === "voice" ? "Απαντάω φωνητικά" : "Απαντάω γραπτά";
  const extra = prefs.easyRead ? " · Προτιμώ απλά, σύντομα μηνύματα" : "";
  return `${receive} · ${send}${extra}`;
}
