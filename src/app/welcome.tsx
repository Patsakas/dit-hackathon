"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { ShieldIcon, UnifyMark } from "@/components/ui/icons";
import { ErrorNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { data } from "@/features/data";
import { useAccessibility } from "@/features/accessibility/provider";
import type { PublicProfile } from "@/lib/types";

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
    <div className="flex flex-1 flex-col">
      <section aria-labelledby="welcome-title" className="hero-band px-4 py-10 sm:px-8 sm:py-14">
        <div className="mx-auto flex max-w-3xl flex-col gap-5">
          <UnifyMark className="h-16 w-[4.4rem]" />
          <PageTitle id="welcome-title" className="text-on-hero! sm:text-6xl!" focusOnMount={false}>
            Η επικοινωνία δεν πρέπει να έχει εμπόδια.
          </PageTitle>
          <p className="max-w-2xl text-xl font-semibold">
            Γράφεις ή μιλάς, όπως σε βολεύει. Ο άλλος το διαβάζει ή το ακούει, όπως βολεύει εκείνον.
          </p>
          <p className="font-display text-2xl font-black">Διαφορετικοί τρόποι. Μία συζήτηση.</p>
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8 sm:px-8">
        {status === "ready" ? (
          <ButtonLink href="/discover" variant="primary" className="self-start text-lg">
            Συνέχεια στην εφαρμογή
          </ButtonLink>
        ) : null}

        <section aria-labelledby="govgr-title" className="flex flex-col gap-3">
          <h2 id="govgr-title" className="font-display text-2xl font-black">
            Νέος λογαριασμός
          </h2>
          <ButtonLink href="/govgr" variant="accent" className="self-start text-lg">
            <ShieldIcon />
            Σύνδεση με gov.gr
          </ButtonLink>
          <p className="text-ink-2">Επαληθεύει μόνο ότι είσαι πραγματικός ενήλικας. Η αναπηρία σου δεν μοιράζεται.</p>
        </section>

        <section aria-labelledby="demo-title" className="flex flex-col gap-3">
          <h2 id="demo-title" className="font-display text-2xl font-black">
            Demo: μπες ως…
          </h2>
          <p className="text-ink-2">
            Για δοκιμή σε δύο καρτέλες: μπες ως Μαρία στη μία και ως Δημήτρης στην άλλη. Τα μηνύματα περνάνε ζωντανά.
          </p>
          {error ? <ErrorNote title={error}>Δοκίμασε ξανά ή διάλεξε άλλο λογαριασμό.</ErrorNote> : null}
          <ul className="grid gap-3 sm:grid-cols-2">
            {accounts.map((account) => (
              <li key={account.id}>
                <button
                  type="button"
                  onClick={() => enter(account.id)}
                  aria-busy={busyId === account.id || undefined}
                  className="target flex w-full flex-col items-start gap-1 rounded-2xl bg-surface p-4 text-left [border-width:var(--border-w)] border-solid border-line hover:bg-surface-2"
                >
                  <span className="text-xl font-bold">
                    {busyId === account.id ? `Σύνδεση ως ${account.displayName}…` : account.displayName}
                  </span>
                  <span className="text-ink-2">{account.communicationSummary}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-ink-2">
          Για την ομάδα: <Link href="/themes">παραλλαγές εμφάνισης</Link> για να διαλέξουμε.
        </p>
      </div>
    </div>
  );
}
