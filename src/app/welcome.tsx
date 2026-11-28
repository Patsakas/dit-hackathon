"use client";

/**
 * Αρχική, σαν την οθόνη «Καλώς ήρθες» των εφαρμογών της Apple:
 * εικονίδιο, μεγάλος τίτλος, τρία χαρακτηριστικά, κύρια ενέργεια, και οι demo λογαριασμοί σε λίστα.
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { AppIcon, ChatIcon, ChevronIcon, LiveIcon, ShieldIcon } from "@/components/ui/icons";
import { ErrorNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";
import { data } from "@/features/data";
import { useAccessibility } from "@/features/accessibility/provider";
import type { PublicProfile } from "@/lib/types";

const FEATURES = [
  {
    Icon: ChatIcon,
    title: "Γράφεις ή μιλάς",
    body: "Όπως σε βολεύει. Ο άλλος το διαβάζει ή το ακούει, όπως βολεύει εκείνον.",
  },
  {
    Icon: LiveIcon,
    title: "Ζωντανή συζήτηση",
    body: "Υπότιτλοι για όσα λέγονται, φωνή για όσα γράφονται, την ώρα που συμβαίνουν.",
  },
  {
    Icon: ShieldIcon,
    title: "Η αναπηρία σου μένει δική σου",
    body: "Οι άλλοι βλέπουν μόνο πώς επικοινωνείς. Όλοι οι λογαριασμοί είναι επαληθευμένοι.",
  },
];

export function Welcome() {
  const { status, signIn } = useAccessibility();
  const router = useRouter();
  const [accounts, setAccounts] = useState<PublicProfile[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    data.listDemoAccounts().then((list) => alive && setAccounts(list));
    return () => {
      alive = false;
    };
  }, []);

  async function enter(userId: string) {
    setBusyId(userId);
    setError(null);
    try {
      await signIn(userId);
      router.push("/discover");
    } catch {
      setError("Η σύνδεση δεν έγινε.");
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-10 px-4 py-10 sm:py-16">
      <div className="flex flex-col items-center gap-4 text-center">
        <AppIcon className="size-24 shadow-lg" />
        <PageTitle focusOnMount={false}>Καλώς ήρθες στο UNIFY</PageTitle>
        <p className="text-title3 text-ink-2">Η επικοινωνία δεν πρέπει να έχει εμπόδια.</p>
      </div>

      <ul className="flex flex-col gap-6 px-2">
        {FEATURES.map(({ Icon, title, body }) => (
          <li key={title} className="flex gap-4">
            <Icon className="size-9 text-accent" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-headline font-semibold">{title}</p>
              <p className="text-subheadline text-ink-2">{body}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-3">
        {status === "ready" ? (
          <ButtonLink href="/discover" variant="primary" className="w-full py-3.5">
            Συνέχεια
          </ButtonLink>
        ) : null}
        <ButtonLink href="/govgr" variant={status === "ready" ? "accent" : "primary"} className="w-full py-3.5">
          <ShieldIcon className="size-5" />
          Σύνδεση με gov.gr
        </ButtonLink>
        <p className="px-1 text-center text-footnote text-ink-2">
          Επαληθεύει μόνο ότι είσαι πραγματικός ενήλικας. Η αναπηρία σου δεν μοιράζεται.
        </p>
      </div>

      <section aria-labelledby="demo-title" className="flex flex-col gap-2">
        <SectionTitle id="demo-title">Demo: μπες ως…</SectionTitle>
        {error ? <ErrorNote title={error}>Δοκίμασε ξανά ή διάλεξε άλλο λογαριασμό.</ErrorNote> : null}
        <ul className="list-group">
          {accounts.map((account) => (
            <li key={account.id}>
              <button
                type="button"
                onClick={() => enter(account.id)}
                aria-busy={busyId === account.id || undefined}
                className="target flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2/50"
              >
                <Avatar name={account.displayName} tone="primary" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-body font-semibold">
                    {busyId === account.id ? `Σύνδεση ως ${account.displayName}…` : account.displayName}
                  </span>
                  <span className="text-subheadline text-ink-2">{account.communicationSummary}</span>
                </span>
                <ChevronIcon className="size-5 text-ink-2" />
              </button>
            </li>
          ))}
        </ul>
        <p className="px-1 text-footnote text-ink-2">
          Για δοκιμή σε δύο καρτέλες: μπες ως Μαρία στη μία και ως Δημήτρης στην άλλη. Τα μηνύματα περνάνε ζωντανά.
        </p>
      </section>
    </div>
  );
}
