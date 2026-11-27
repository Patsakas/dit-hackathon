/**
 * Adaptive Accessibility Engine: αρχικές προτιμήσεις από τις ανάγκες.
 * Ιδιοκτησία: branch `frontend`.
 *
 * Είναι μόνο ΑΦΕΤΗΡΙΑ: το onboarding τις δείχνει στον χρήστη και εκείνος αποφασίζει.
 * Η αναπηρία δεν καθορίζει αυτόματα τις ανάγκες κανενός.
 */

import type { AccessibilityNeeds, AccessibilityPreferences } from "@/lib/types";

export function defaultPreferencesFor(needs: AccessibilityNeeds): AccessibilityPreferences {
  const blind = needs.vision === "blind";
  const lowVision = needs.vision === "low_vision";
  const deaf = needs.hearing === "deaf";
  const hardOfHearing = needs.hearing === "hard_of_hearing";
  const nonSpeaking = needs.speech === "non_speaking";
  const limitedHands = needs.dexterity === "limited";

  return {
    // Τυφλός ή δυσκολία στα χέρια → φωνή. Μη ομιλών → κείμενο.
    sendMode: nonSpeaking ? "text" : blind || limitedHands ? "voice" : "text",
    // Κωφοτυφλός (τυφλός + κωφός): ΟΛΑ ως κείμενο, που το screen reader στέλνει σε οθόνη braille. Ποτέ ήχος.
    receiveText: blind && !deaf ? "audio" : "text",
    receiveVoice: deaf ? "text" : blind ? "audio" : hardOfHearing ? "both" : "both",
    autoPlayAudio: blind && !deaf,
    easyRead: needs.cognitive === "easy_read",
    smartReplies: nonSpeaking || limitedHands,
    textScale: lowVision ? 1.5 : 1,
    highContrast: lowVision,
    reduceMotion: false,
    largeTargets: limitedHands || lowVision,
    visualAlerts: deaf || hardOfHearing,
  };
}
