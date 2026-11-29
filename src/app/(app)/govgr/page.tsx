import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { CheckIcon, CloseIcon, ShieldIcon } from "@/components/ui/icons";
import { InfoNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";

export const metadata: Metadata = { title: "Σύνδεση με gov.gr" };

/** Γραμμή λίστας με εικονίδιο. Το εικονίδιο είναι διακοσμητικό: το νόημα το λέει ο τίτλος της ομάδας. */
function Row({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3 px-4 py-3 text-body">
      {icon}
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}

// Mock οθόνη συναίνεσης (μόνο οπτική στο MVP, χωρίς πραγματική σύνδεση),
// στο ύφος των οθονών άδειας του iOS: εικονίδιο, τίτλος, τι μοιράζεται και τι όχι.
export default function GovGrConsent() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-8 sm:py-12">
      <div className="flex flex-col items-center gap-3 text-center">
        <span aria-hidden="true" className="grid size-20 place-items-center rounded-2xl bg-tint text-accent">
          <ShieldIcon className="size-11" />
        </span>
        <PageTitle>Σύνδεση με gov.gr</PageTitle>
        <p className="text-body text-ink-2">
          Πώς επικοινωνείς το λες εσύ, στο επόμενο βήμα, και μπορείς να το αλλάξεις όποτε θέλεις.
        </p>
      </div>

      <section aria-labelledby="shared-title" className="flex flex-col gap-2">
        <SectionTitle id="shared-title">Τι μοιραζόμαστε με το UNIFY</SectionTitle>
        <ul className="list-group">
          <Row icon={<CheckIcon className="mt-0.5 size-5 text-success" />}>
            Ότι είσαι πραγματικός, επαληθευμένος ενήλικας.
          </Row>
        </ul>
      </section>

      <section aria-labelledby="not-shared-title" className="flex flex-col gap-2">
        <SectionTitle id="not-shared-title">Τι ΔΕΝ μοιραζόμαστε</SectionTitle>
        <ul className="list-group">
          <Row icon={<CloseIcon className="mt-0.5 size-5 text-danger" />}>
            Την αναπηρία σου, διάγνωση ή ποσοστό αναπηρίας.
          </Row>
          <Row icon={<CloseIcon className="mt-0.5 size-5 text-danger" />}>
            Τους κωδικούς σου. Δεν τους γράφεις ποτέ μέσα στο UNIFY.
          </Row>
        </ul>
      </section>

      <InfoNote
        title="Στο demo η σύνδεση με gov.gr δεν είναι ενεργή."
        action={
          <ButtonLink href="/" variant="primary">
            Επιστροφή στην αρχική
          </ButtonLink>
        }
      >
        Γύρνα στην αρχική και διάλεξε έναν demo λογαριασμό.
      </InfoNote>
    </div>
  );
}
