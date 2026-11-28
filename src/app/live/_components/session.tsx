"use client";

/**
 * Ο συνδεδεμένος χρήστης και το ΔΙΚΟ του accessibility profile, για τις οθόνες live και voice.
 *
 * Το `DemoSignIn` είναι ΠΡΟΣΩΡΙΝΟ εργαλείο δοκιμής του ai-bridge: η κανονική σύνδεση είναι
 * οθόνη του frontend (αρχική σελίδα). Μετά το merge, όποιος δεν έχει συνδεθεί μπορεί να
 * σταλεί εκεί αντί να βλέπει αυτή τη λίστα.
 */

import { useCallback, useEffect, useState } from "react";
import { defaultPreferencesFor } from "@/features/accessibility/defaults";
import { data } from "@/features/data";
import type { AccessibilityNeeds, AccessibilityProfile, PublicProfile } from "@/lib/types";
import { button } from "./ui";

const NO_NEEDS: AccessibilityNeeds = {
  vision: "none",
  hearing: "none",
  speech: "none",
  mobility: "none",
  dexterity: "none",
  cognitive: "none",
};

export type Session =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "ready"; me: PublicProfile; profile: AccessibilityProfile };

export function useSession(): Session & { reload(): void } {
  const [session, setSession] = useState<Session>({ status: "loading" });

  const reload = useCallback(() => {
    void (async () => {
      const me = await data.getCurrentUser();
      if (!me) {
        setSession({ status: "signed-out" });
        return;
      }
      // Χωρίς onboarding ακόμα: οι προεπιλογές του καθολικού σχεδιασμού.
      const profile = (await data.getMyAccessibilityProfile()) ?? {
        userId: me.id,
        needs: NO_NEEDS,
        prefs: defaultPreferencesFor(NO_NEEDS),
      };
      setSession({ status: "ready", me, profile });
    })();
  }, []);

  useEffect(reload, [reload]);

  return { ...session, reload };
}

export function DemoSignIn({ onSignedIn }: { onSignedIn(): void }) {
  const [accounts, setAccounts] = useState<PublicProfile[] | null>(null);

  useEffect(() => {
    data.listDemoAccounts().then(setAccounts, () => setAccounts([]));
  }, []);

  return (
    <section aria-labelledby="demo-sign-in-title" className="flex flex-col gap-4">
      <h2 id="demo-sign-in-title" className="text-2xl font-bold">
        Σύνδεση για δοκιμή
      </h2>
      <p className="max-w-prose text-lg">
        Δεν έχεις συνδεθεί. Διάλεξε έναν demo λογαριασμό. Για να δοκιμάσεις ζωντανή συζήτηση, άνοιξε δεύτερη καρτέλα
        και σύνδεσε εκεί άλλον λογαριασμό.
      </p>
      {accounts === null ? (
        <output aria-live="polite" className="block">Φόρτωση λογαριασμών…</output>
      ) : (
        <ul className="flex flex-col gap-3">
          {accounts.map((account) => (
            <li key={account.id}>
              <button
                type="button"
                className={`${button.secondary(false)} w-full flex-col items-start py-3 text-left`}
                onClick={async () => {
                  await data.signInAsDemo(account.id);
                  onSignedIn();
                }}
              >
                <span className="text-lg">Σύνδεση ως {account.displayName}</span>
                <span className="text-base font-normal">{account.communicationSummary}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
