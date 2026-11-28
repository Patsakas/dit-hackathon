/**
 * Σφάλματα αναγνώρισης ομιλίας (`ListenCallbacks.onError`).
 *
 * Συμβατότητα: το `error.message` είναι ο κωδικός του Web Speech API (π.χ. "not-allowed"), όπως ήταν
 * πάντα στο mock: το chat του frontend τον διαβάζει από εκεί. Ο ίδιος κωδικός είναι και στο `error.cause`.
 * Για κείμενο προς τον χρήστη: `describeSpeechError(error)` = τι πήγε στραβά + τι να κάνει.
 */

const MESSAGES: Record<string, string> = {
  "no-speech": "Δεν ακούσαμε τίποτα. Πάτα ξανά το μικρόφωνο ή γράψε το μήνυμα.",
  "audio-capture": "Δεν βρέθηκε μικρόφωνο. Σύνδεσε ένα μικρόφωνο και πάτα ξανά, ή γράψε το μήνυμα.",
  "not-allowed":
    "Δεν έχουμε άδεια για το μικρόφωνο. Επίτρεψέ το από το εικονίδιο δίπλα στη διεύθυνση της σελίδας και πάτα ξανά το μικρόφωνο.",
  "service-not-allowed": "Ο browser δεν επιτρέπει την αναγνώριση ομιλίας. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα.",
  // Το Chromium και το Brave δίνουν πάντα "network": δεν έχουν τα keys της Google για αναγνώριση ομιλίας.
  network:
    "Η αναγνώριση ομιλίας δεν απάντησε. Χρειάζεται internet και Google Chrome ή Microsoft Edge (όχι Chromium ή Brave). Δοκίμασε ξανά, ή γράψε το μήνυμα.",
  "insecure-context":
    "Το μικρόφωνο ανοίγει μόνο από ασφαλή σύνδεση. Άνοιξε τη σελίδα από το localhost ή από διεύθυνση https, ή γράψε το μήνυμα.",
  "language-not-supported": "Ο browser δεν αναγνωρίζει ελληνικά. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα.",
  unsupported: "Η αναγνώριση ομιλίας δεν υποστηρίζεται σε αυτόν τον browser. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα.",
};

const FALLBACK = "Κάτι πήγε στραβά με το μικρόφωνο. Πάτα ξανά ή γράψε το μήνυμα.";

/** Ο κωδικός του σφάλματος ("no-speech", "not-allowed", "unsupported"…). */
export function speechErrorCode(error: Error): string {
  return typeof error.cause === "string" ? error.cause : error.message;
}

export function speechError(code: string): Error {
  if (code === "unsupported") {
    // Το κείμενο αυτό το δείχνει αυτούσιο το frontend (ψάχνει «υποστηρίζεται»).
    return new Error("Η αναγνώριση ομιλίας δεν υποστηρίζεται σε αυτόν τον browser (δοκίμασε Chrome).", {
      cause: code,
    });
  }
  return new Error(code, { cause: code });
}

/** Μήνυμα για τον χρήστη, σε απλά ελληνικά. */
export function describeSpeechError(error: Error): string {
  return MESSAGES[speechErrorCode(error)] ?? FALLBACK;
}
