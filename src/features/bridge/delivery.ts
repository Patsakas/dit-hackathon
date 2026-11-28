/**
 * Universal Communication Engine: ο κανόνας δρομολόγησης.
 * Ιδιοκτησία: branch `ai-bridge` (το frontend απλώς το καλεί).
 * Συμβόλαιο: docs/communication-contract.md · Έλεγχος: `npm run check:contract`
 *
 * Βασική αρχή: η μετατροπή γίνεται στον client του ΠΑΡΑΛΗΠΤΗ, με βάση το ΔΙΚΟ του
 * (ιδιωτικό) accessibility profile. Ο αποστολέας δεν μαθαίνει ποτέ τις ανάγκες του άλλου.
 * Γι' αυτό δεν υπάρχει κώδικας «ανά ζευγάρι»: κάθε ζευγάρι = (πώς στέλνει ο Α) × (πώς λαμβάνει ο Β).
 *
 * Το κείμενο αποδίδεται ΠΑΝΤΑ στο DOM (screen readers, οθόνες braille, fallback). Ο ήχος είναι επιπλέον.
 *
 * ⚠️ Μόνο `import type` σε αυτό το αρχείο: το τρέχει και το Node (check:contract) χωρίς bundler.
 */

import type {
  AccessibilityProfile,
  DeliveryPlan,
  LiveDeliveryOptions,
  LiveDeliveryPlan,
  LiveEvent,
  Message,
  PublicProfile,
  ReceiveFormat,
} from "@/lib/types";

export type { DeliveryPlan, LiveDeliveryPlan } from "@/lib/types";

const wantsAudio = (format: ReceiveFormat) => format === "audio" || format === "both";

/** Πώς αποδίδεται ένα αποθηκευμένο μήνυμα (chat) στον παραλήπτη. */
export function planDelivery(
  message: Message,
  recipient: AccessibilityProfile,
  sender: PublicProfile | null,
  isOwnMessage: boolean,
): DeliveryPlan {
  const isTranscript = message.kind === "voice";

  if (isOwnMessage) {
    // Τα δικά μου: μόνο κείμενο (και η ετικέτα, για να βλέπω τι ακριβώς στάλθηκε από τη φωνή μου).
    return {
      speak: false,
      autoPlay: false,
      audioSource: "tts",
      easyRead: false,
      isTranscript,
      announce: false,
      visualAlert: false,
    };
  }

  const { prefs } = recipient;
  const format = message.kind === "voice" ? prefs.receiveVoice : prefs.receiveText;
  const speak = wantsAudio(format);
  const autoPlay = speak && prefs.autoPlayAudio;

  return {
    speak,
    autoPlay,
    // Η αληθινή φωνή όταν υπάρχει. Αλλιώς (κείμενο ή αποτυχημένο upload) TTS με τη φωνή του αποστολέα.
    audioSource: message.kind === "voice" && message.audioUrl ? "original" : "tts",
    voiceId: sender?.voiceId,
    easyRead: prefs.easyRead,
    isTranscript,
    announce: !autoPlay,
    visualAlert: prefs.visualAlerts,
  };
}

/** Πώς αποδίδεται ένα live event (δεν αποθηκεύεται) στον παραλήπτη. */
export function planLiveDelivery(
  event: LiveEvent,
  recipient: AccessibilityProfile,
  sender: PublicProfile | null,
  options: LiveDeliveryOptions = {},
): LiveDeliveryPlan {
  const { prefs } = recipient;
  const quiet: LiveDeliveryPlan = {
    show: true,
    announce: false,
    speak: false,
    voiceId: sender?.voiceId,
    easyRead: false,
    visualAlert: false,
  };

  switch (event.type) {
    case "caption": {
      // Partial: μόνο οπτικά (ζωντανός υπότιτλος). Ποτέ aria-live, ποτέ TTS.
      if (!event.final) return quiet;
      const hearsVoice = wantsAudio(prefs.receiveVoice);
      return {
        ...quiet,
        // Από απόσταση: όποιος θέλει ήχο ακούει τη φράση με TTS (στο MVP δεν μεταδίδουμε ροή ήχου).
        // Στο ίδιο τραπέζι: ακούει ήδη την αληθινή φωνή, οπότε ούτε TTS ούτε aria-live (θα ήταν διπλό).
        // ΕΚΤΟΣ από τη νοηματική: τα νοήματα δεν ακούγονται, οπότε η πρόταση εκφωνείται και στο ίδιο τραπέζι.
        speak: hearsVoice && (!options.colocated || event.via === "sign"),
        // Όποιος δεν ακούει (Κωφός, κωφοτυφλός με braille): ανακοίνωση του τελικού κειμένου.
        announce: !hearsVoice,
        easyRead: prefs.easyRead,
        visualAlert: prefs.visualAlerts,
      };
    }
    case "typed": {
      // Γραπτό κείμενο: ο παραλήπτης που θέλει ήχο το ακούει, και στο ίδιο τραπέζι.
      const speak = wantsAudio(prefs.receiveText);
      return {
        ...quiet,
        speak,
        announce: !speak,
        easyRead: prefs.easyRead,
        visualAlert: prefs.visualAlerts,
      };
    }
    case "typing":
      // Ένδειξη «γράφει…» σε role="status" που αλλάζει μόνο στην αρχή/τέλος (όχι ανά πλήκτρο).
      return quiet;
    case "presence":
      return { ...quiet, announce: true, visualAlert: prefs.visualAlerts };
  }
}
