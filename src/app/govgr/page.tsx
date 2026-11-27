import type { Metadata } from "next";
import Link from "next/link";
import { ShieldIcon } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Σύνδεση με gov.gr" };

// Mock οθόνη συναίνεσης (μόνο οπτική στο MVP, χωρίς πραγματική σύνδεση).
export default function GovGrConsent() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-8">
      <h1 className="font-display text-3xl font-black sm:text-4xl">Σύνδεση με gov.gr</h1>
      <div className="flex gap-3 rounded-2xl bg-surface p-5 [border-width:var(--border-w)] border-solid border-line">
        <ShieldIcon className="size-8 text-accent" />
        <div className="flex min-w-0 flex-col gap-3 text-lg">
          <p className="font-bold">Τι μοιραζόμαστε με το UNIFY:</p>
          <ul className="list-disc pl-6">
            <li>ότι είσαι πραγματικός, επαληθευμένος ενήλικας.</li>
          </ul>
          <p className="font-bold">Τι ΔΕΝ μοιραζόμαστε:</p>
          <ul className="list-disc pl-6">
            <li>την αναπηρία σου, διάγνωση ή ποσοστό αναπηρίας,</li>
            <li>τους κωδικούς σου (δεν τους γράφεις ποτέ μέσα στο UNIFY).</li>
          </ul>
          <p>
            Πώς επικοινωνείς το λες εσύ, στο επόμενο βήμα, και μπορείς να το αλλάξεις όποτε θέλεις.
          </p>
        </div>
      </div>
      <p className="rounded-2xl bg-surface-2 p-4">
        <strong>Στο demo</strong> η σύνδεση με gov.gr δεν είναι ενεργή. Γύρνα στην αρχική και διάλεξε έναν demo
        λογαριασμό.
      </p>
      <Link href="/" className="text-lg font-semibold">
        Επιστροφή στην αρχική
      </Link>
    </div>
  );
}
