import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";

export const metadata: Metadata = { title: "Βοήθεια" };

const LIST = "flex list-disc flex-col gap-2 pl-5 marker:text-ink-2";

/** Ενότητα οδηγιών: τίτλος πάνω από λευκή κάρτα, όπως στον Οδηγό χρήσης του iPhone. */
function HelpSection({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <SectionTitle id={id}>{title}</SectionTitle>
      <div className="card flex flex-col gap-2 p-4 text-body">{children}</div>
    </section>
  );
}

// Οδηγίες χρήσης: κι αυτές μέρος της «αδιάσπαστης αλυσίδας» (docs/accessibility-rules.md §8).
export default function HelpPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-6 sm:py-8">
      <PageTitle className="px-1">Βοήθεια</PageTitle>

      <HelpSection id="h-idea" title="Πώς δουλεύει το UNIFY">
        <p>
          Στέλνεις όπως σε βολεύει: γράφοντας ή μιλώντας. Ο άλλος λαμβάνει όπως βολεύει εκείνον: ως κείμενο, ως ήχο ή
          και τα δύο. Κανείς δεν χρειάζεται να αλλάξει τον τρόπο που επικοινωνεί, και κανείς δεν μαθαίνει τις ανάγκες
          του άλλου.
        </p>
      </HelpSection>

      <HelpSection id="h-send" title="Αποστολή μηνύματος">
        <ul className={LIST}>
          <li>
            <strong>Γράφοντας:</strong> γράψε στο πεδίο και πάτα «Αποστολή» ή Enter. Για νέα γραμμή: Shift + Enter.
          </li>
          <li>
            <strong>Μιλώντας:</strong> πάτα μία φορά «Πάτα και μίλα», μίλα, και πάτα ξανά για να σταματήσεις. Δεν
            χρειάζεται να κρατάς το κουμπί. Έλεγξε ή άκου το κείμενο και πάτα «Αποστολή».
          </li>
          <li>
            <strong>Προτάσεις AI:</strong> αν τις έχεις ανοίξει, εμφανίζονται 3 έτοιμες απαντήσεις. Όταν πατάς μία,
            μπαίνει στο πεδίο. Τίποτα δεν στέλνεται χωρίς να πατήσεις «Αποστολή».
          </li>
        </ul>
      </HelpSection>

      <HelpSection id="h-receive" title="Λήψη μηνυμάτων">
        <ul className={LIST}>
          <li>Κάθε μήνυμα υπάρχει πάντα και ως κείμενο, και για οθόνες braille.</li>
          <li>Με «Άκου» ακούς ένα μήνυμα, με «Σταμάτα» σταματάς την εκφώνηση.</li>
          <li>
            Η ετικέτα <strong>«Μεταγραφή φωνής»</strong> σημαίνει ότι ο άλλος μίλησε και το κείμενο το έφτιαξε AI. Μπορεί
            να έχει μικρά λάθη.
          </li>
          <li>
            Με <strong>Εύκολη Ανάγνωση</strong> βλέπεις μια πιο απλή εκδοχή. Το πρωτότυπο είναι πάντα ένα πάτημα μακριά.
          </li>
        </ul>
      </HelpSection>

      <HelpSection id="h-settings" title="Ρυθμίσεις">
        <p>
          Μέγεθος γραμμάτων, υψηλή αντίθεση, μεγάλα κουμπιά, λιγότερη κίνηση, αυτόματη εκφώνηση και οπτικές ειδοποιήσεις
          αλλάζουν όποτε θέλεις από τις <Link href="/settings">Ρυθμίσεις</Link>.
        </p>
      </HelpSection>

      <HelpSection id="h-privacy" title="Ιδιωτικότητα και ασφάλεια">
        <ul className={LIST}>
          <li>Οι ανάγκες σου φαίνονται μόνο σε σένα. Οι άλλοι βλέπουν μόνο πώς επικοινωνείς.</li>
          <li>Δείχνουμε μόνο την περιοχή σου, ποτέ απόσταση ή διεύθυνση.</li>
          <li>Σε κάθε συνομιλία, το κουμπί «Ασφάλεια» έχει «Αποκλεισμός» και «Αναφορά».</li>
        </ul>
        <p className="mt-1 font-semibold">
          Αν νιώθεις ότι κινδυνεύεις, κάλεσε το <a href="tel:112">112</a>.
        </p>
      </HelpSection>
    </div>
  );
}
