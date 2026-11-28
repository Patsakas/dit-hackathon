/**
 * Φύλακας (σχέδιο «Γέφυρα», οθόνη 4): προειδοποίηση για πιθανή απάτη. Ιδιοκτησία: `ai-bridge`.
 *
 * Τρέχει ΜΟΝΟ στη συσκευή του παραλήπτη, πάνω σε μηνύματα που ήδη έλαβε. Δεν στέλνει τίποτα πουθενά
 * και ο αποστολέας δεν το μαθαίνει («Μόνο εσύ βλέπεις αυτή την ειδοποίηση»).
 *
 * Τίμια: ψάχνει ΣΥΓΚΕΚΡΙΜΕΝΑ μοτίβα (αίτημα για χρήματα, κωδικούς ή στοιχεία κάρτας, ύποπτους συνδέσμους).
 * Δεν πιάνει κάθε απάτη και μπορεί να κάνει λάθος. Γι' αυτό δεν σβήνει και δεν μπλοκάρει τίποτα:
 * κρύβει το μήνυμα πίσω από μια προειδοποίηση, και αποφασίζει ο άνθρωπος (κανόνες §5: το AI είναι πρώτο φίλτρο).
 * Καθαρή συνάρτηση: ελέγχεται χωρίς browser.
 */

export type GuardReason = "money" | "credentials" | "link";

export interface GuardWarning {
  reason: GuardReason;
  /** Τι βρήκε, σε απλά ελληνικά (ποτέ κατηγορία για το άτομο). */
  warning: string;
}

/** Πεζά, χωρίς τόνους, για να πιάνει «Στείλε», «στειλε», «ΣΤΕΊΛΕ». */
function normalize(text: string): string {
  return text.toLocaleLowerCase("el").normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

const ASK = /(στειλ|δωσ|δανεισ|καταθεσ|μεταφερ|πληρωσ|βαλε|χρειαζομαι|θελω|ριξε)/;
const MONEY = /(\d+\s?(€|ευρω|ευρο|eur)|€\s?\d+|χρηματ|λεφτα|λεφτ|iban|revolut|western union|moneygram|bitcoin|crypto|κρυπτο|paysafe|κουπονι|δωροκαρτ|gift ?card|κατ[αά]θεση)/;
const CREDENTIALS = /(κωδικ|pin\b|cvv|cvc|αριθμο (της )?καρτας|στοιχεια (της )?καρτας|ημερομηνια ληξης|ταυτοτητ|αμκα|αφμ|one.?time|otp|sms που (σου )?ηρθε)/;
const LINK = /(https?:\/\/|www\.)\S+/;
const SHORTENER = /(bit\.ly|tinyurl|t\.co\/|goo\.gl|is\.gd|cutt\.ly|rb\.gy)/;

export function checkMessage(text: string): GuardWarning | null {
  const t = normalize(text);
  if (CREDENTIALS.test(t) && /(στειλ|δωσ|πες|γραψ|χρειαζομαι|θελω)/.test(t)) {
    return {
      reason: "credentials",
      warning: "Αυτό το μήνυμα ζητάει κωδικούς ή στοιχεία κάρτας. Κανείς δεν χρειάζεται να τα ξέρει.",
    };
  }
  if (MONEY.test(t) && ASK.test(t)) {
    return { reason: "money", warning: "Αυτό το άτομο ζητάει χρήματα. Συχνά είναι απάτη." };
  }
  if (LINK.test(t) && SHORTENER.test(t)) {
    return {
      reason: "link",
      warning: "Αυτό το μήνυμα έχει σύνδεσμο που κρύβει πού οδηγεί. Μην τον ανοίξεις αν δεν ξέρεις το άτομο.",
    };
  }
  return null;
}
