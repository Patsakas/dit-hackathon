/**
 * Universal Communication Engine: ο κανόνας δρομολόγησης.
 * Ιδιοκτησία: branch `ai-bridge` (το frontend απλώς το καλεί).
 *
 * Βασική αρχή: η μετατροπή γίνεται στον client του ΠΑΡΑΛΗΠΤΗ, με βάση το ΔΙΚΟ του
 * (ιδιωτικό) accessibility profile. Ο αποστολέας δεν μαθαίνει ποτέ τις ανάγκες του άλλου.
 *
 * Το κείμενο αποδίδεται ΠΑΝΤΑ στο DOM (screen readers, fallback). Ο ήχος είναι επιπλέον.
 */

import type { AccessibilityProfile, Message, PublicProfile } from "@/lib/types";

export interface DeliveryPlan {
  /** Να προσφερθεί/γίνει εκφώνηση. */
  speak: boolean;
  /** Αυτόματη αναπαραγωγή μόλις φτάσει (αλλιώς κουμπί ▶). */
  autoPlay: boolean;
  /** "original" = η αρχική ηχογράφηση του αποστολέα, "tts" = σύνθεση φωνής. */
  audioSource: "original" | "tts";
  /** Η φωνή του αποστολέα για TTS. */
  voiceId?: string;
  /** Να εμφανιστεί (και) σε Εύκολη Ανάγνωση. */
  easyRead: boolean;
}

export function planDelivery(
  message: Message,
  recipient: AccessibilityProfile,
  sender: PublicProfile | null,
  isOwnMessage: boolean,
): DeliveryPlan {
  if (isOwnMessage) {
    return { speak: false, autoPlay: false, audioSource: "tts", easyRead: false };
  }

  const format = message.kind === "voice" ? recipient.prefs.receiveVoice : recipient.prefs.receiveText;
  const speak = format === "audio" || format === "both";

  return {
    speak,
    autoPlay: speak && recipient.prefs.autoPlayAudio,
    audioSource: message.kind === "voice" && message.audioUrl ? "original" : "tts",
    voiceId: sender?.voiceId,
    easyRead: recipient.prefs.easyRead,
  };
}
