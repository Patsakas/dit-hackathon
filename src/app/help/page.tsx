import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Βοήθεια" };

// Οδηγίες χρήσης: κι αυτές μέρος της «αδιάσπαστης αλυσίδας» (docs/accessibility-rules.md §8).
export default function HelpPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 sm:px-8">
      <h1 className="font-display text-3xl font-black sm:text-4xl">Βοήθεια</h1>

      <section aria-labelledby="h-idea" className="flex flex-col gap-2 text-lg">
        <h2 id="h-idea" className="font-display text-2xl font-black">
          Πώς δουλεύει το UNIFY
        </h2>
        <p>
          Στέλνεις όπως σε βολεύει: γράφοντας ή μιλώντας. Ο άλλος λαμβάνει όπως βολεύει εκείνον: ως κείμενο, ως ήχο ή
          και τα δύο. Κανείς δεν χρειάζεται να αλλάξει τον τρόπο που επικοινωνεί, και κανείς δεν μαθαίνει τις ανάγκες
          του άλλου.
        </p>
      </section>

      <section aria-labelledby="h-send" className="flex flex-col gap-2 text-lg">
        <h2 id="h-send" className="font-display text-2xl font-black">
          Αποστολή μηνύματος
        </h2>
        <ul className="list-disc pl-6">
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
      </section>

      <section aria-labelledby="h-receive" className="flex flex-col gap-2 text-lg">
        <h2 id="h-receive" className="font-display text-2xl font-black">
          Λήψη μηνυμάτων
        </h2>
        <ul className="list-disc pl-6">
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
      </section>

      <section aria-labelledby="h-settings" className="flex flex-col gap-2 text-lg">
        <h2 id="h-settings" className="font-display text-2xl font-black">
          Ρυθμίσεις
        </h2>
        <p>
          Μέγεθος γραμμάτων, υψηλή αντίθεση, μεγάλα κουμπιά, λιγότερη κίνηση, αυτόματη εκφώνηση και οπτικές ειδοποιήσεις
          αλλάζουν όποτε θέλεις από τις <Link href="/settings">Ρυθμίσεις</Link>.
        </p>
      </section>

      <section aria-labelledby="h-privacy" className="flex flex-col gap-2 text-lg">
        <h2 id="h-privacy" className="font-display text-2xl font-black">
          Ιδιωτικότητα και ασφάλεια
        </h2>
        <ul className="list-disc pl-6">
          <li>Οι ανάγκες σου φαίνονται μόνο σε σένα. Οι άλλοι βλέπουν μόνο πώς επικοινωνείς.</li>
          <li>Δείχνουμε μόνο την περιοχή σου, ποτέ απόσταση ή διεύθυνση.</li>
          <li>Σε κάθε συνομιλία, το κουμπί «Ασφάλεια» έχει «Αποκλεισμός» και «Αναφορά».</li>
          <li>Αν νιώθεις ότι κινδυνεύεις, κάλεσε το 112.</li>
        </ul>
      </section>
    </div>
  );
}
