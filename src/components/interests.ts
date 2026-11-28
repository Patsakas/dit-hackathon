/**
 * Ενδιαφέροντα: έτοιμη λίστα για επιλογή (αντί για ελεύθερο κείμενο με κόμματα), ώστε να ταιριάζουν
 * μεταξύ τους και να μπορούμε να δείξουμε «τι έχετε κοινό». Ο χρήστης μπορεί να προσθέσει και δικά του.
 * Περιέχει όλα τα ενδιαφέροντα των demo χρηστών (src/lib/demo-data.ts).
 */

export const INTEREST_GROUPS: { title: string; items: string[] }[] = [
  {
    title: "Πολιτισμός και τέχνες",
    items: ["Μουσική", "Σινεμά", "Θέατρο", "Βιβλία", "Podcasts", "Σχέδιο", "Φωτογραφία", "Χορός"],
  },
  {
    title: "Έξοδος και παρέα",
    items: ["Καφές", "Φαγητό έξω", "Μαγειρική", "Συναυλίες", "Ταξίδια", "Περίπατοι", "Φύση"],
  },
  {
    title: "Παιχνίδια και τεχνολογία",
    items: ["Gaming", "Επιτραπέζια", "Τεχνολογία", "Προγραμματισμός"],
  },
  {
    title: "Αθλητισμός",
    items: ["Ποδόσφαιρο", "Μπάσκετ", "Κολύμβηση", "Γυμναστική", "Γιόγκα", "Μπότσια", "Τένις"],
  },
  {
    title: "Άλλα",
    items: ["Ζώα", "Εθελοντισμός", "Γλώσσες", "Νοηματική γλώσσα", "Κηπουρική"],
  },
];

export const MAX_INTERESTS = 12;

/** Για σύγκριση: χωρίς τόνους, πεζά, χωρίς κενά στις άκρες («Καφές» = «καφες»). */
export function interestKey(interest: string): string {
  return interest
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("el")
    .trim()
    .replace(/\s+/g, " ");
}

const CATALOG = new Map(INTEREST_GROUPS.flatMap((g) => g.items).map((item) => [interestKey(item), item]));

/** Αν υπάρχει στη λίστα, η «επίσημη» γραφή του (π.χ. «καφες» → «Καφές»). Αλλιώς όπως το έγραψε ο χρήστης. */
export function canonicalInterest(interest: string): string {
  const clean = interest.trim().replace(/\s+/g, " ");
  return CATALOG.get(interestKey(clean)) ?? clean;
}

export function isCatalogInterest(interest: string): boolean {
  return CATALOG.has(interestKey(interest));
}

/** Τα ενδιαφέροντα του `theirs` που έχω κι εγώ, με τη δική του σειρά και γραφή. */
export function commonInterests(mine: string[], theirs: string[]): string[] {
  const own = new Set(mine.map(interestKey));
  return theirs.filter((interest) => own.has(interestKey(interest)));
}
