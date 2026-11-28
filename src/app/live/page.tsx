"use client";

/**
 * /live: «Με ποιον θες να μιλήσεις ζωντανά;» Ιδιοκτησία: branch `ai-bridge`.
 * Το frontend μπορεί επίσης να ανοίγει απευθείας το `/live/<conversationId>` από το chat.
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { data } from "@/features/data";
import type { PublicProfile } from "@/lib/types";
import { DemoSignIn, useSession } from "./_components/session";
import { button } from "./_components/ui";

export default function LiveLobbyPage() {
  const session = useSession();

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-bold">Ζωντανή συζήτηση</h1>
      {session.status === "loading" && <output aria-live="polite" className="block">Φόρτωση…</output>}
      {session.status === "signed-out" && <DemoSignIn onSignedIn={session.reload} />}
      {session.status === "ready" && (
        <PeopleList me={session.me} large={session.profile.prefs.largeTargets} onSignOut={session.reload} />
      )}
    </main>
  );
}

function PeopleList({ me, large, onSignOut }: { me: PublicProfile; large: boolean; onSignOut(): void }) {
  const router = useRouter();
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    data.listDiscover().then(setPeople, () =>
      setError("Δεν φορτώθηκε η λίστα ατόμων. Ανανέωσε τη σελίδα για να ξαναδοκιμάσεις."),
    );
  }, []);

  async function start(other: PublicProfile) {
    setError(null);
    try {
      const conversation = await data.getOrCreateConversation(other.id);
      router.push(`/live/${encodeURIComponent(conversation.id)}`);
    } catch {
      setError(`Δεν ξεκίνησε η συζήτηση με ${other.displayName}. Πάτα ξανά το κουμπί.`);
    }
  }

  return (
    <>
      <p className="text-lg">
        Συνδεδεμένος λογαριασμός: <strong>{me.displayName}</strong>.{" "}
        <button
          type="button"
          className={`${button.secondary(large)} ml-2`}
          onClick={async () => {
            await data.signOut();
            onSignOut();
          }}
        >
          Αποσύνδεση
        </button>
      </p>

      {error && (
        <p role="alert" className="rounded-xl border-2 border-red-700 p-4 text-lg dark:border-red-300">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      )}

      <section aria-labelledby="people-title" className="flex flex-col gap-4">
        <h2 id="people-title" className="text-2xl font-bold">
          Με ποιον θες να μιλήσεις;
        </h2>
        {people === null && !error && <output aria-live="polite" className="block">Φόρτωση…</output>}
        {people?.length === 0 && <p>Δεν υπάρχει ακόμα κανείς στη λίστα.</p>}
        <ul className="flex flex-col gap-3">
          {people?.map((person) => (
            <li key={person.id} className="flex flex-col gap-2 rounded-xl border-2 border-neutral-300 p-4 dark:border-neutral-600">
              <h3 className="text-xl font-semibold">{person.displayName}</h3>
              <p>{person.communicationSummary}</p>
              <button type="button" className={`${button.primary(large)} self-start`} onClick={() => start(person)}>
                Ξεκίνα ζωντανή συζήτηση με {person.displayName}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
