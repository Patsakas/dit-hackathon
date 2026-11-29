"use client";

/**
 * /live: «Με ποιον θες να μιλήσεις ζωντανά;» Ιδιοκτησία: branch `ai-bridge`.
 * Δείχνει μόνο όσους έχω ήδη συνομιλία (μετά από match). Το chat ανοίγει επίσης απευθείας το `/live/<conversationId>`.
 */

import Link from "next/link";
import { useEffect, useState } from "react";
import { data } from "@/features/data";
import type { PublicProfile } from "@/lib/types";
import { DemoSignIn, useSession } from "./_components/session";
import { button } from "./_components/ui";

export default function LiveLobbyPage() {
  const session = useSession();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-bold">Ζωντανή συζήτηση</h1>
      {session.status === "loading" && <p role="status">Φόρτωση…</p>}
      {session.status === "signed-out" && <DemoSignIn onSignedIn={session.reload} />}
      {session.status === "ready" && (
        <PeopleList me={session.me} large={session.profile.prefs.largeTargets} onSignOut={session.reload} />
      )}
    </div>
  );
}

type Contact = { conversationId: string; person: PublicProfile };

/**
 * Μόνο όσοι έχουν ήδη συνομιλία μαζί μου: συνομιλία ανοίγει ΜΟΝΟ μετά από match (contract §3.6).
 * Για τους υπόλοιπους δείχνουμε τον δρόμο: Ανακάλυψη → like → match.
 */
function PeopleList({ me, large, onSignOut }: { me: PublicProfile; large: boolean; onSignOut(): void }) {
  const [contacts, setContacts] = useState<Contact[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const conversations = await data.listConversations();
      const found = await Promise.all(
        conversations.map(async (conversation): Promise<Contact | null> => {
          const otherId = conversation.memberIds.find((id) => id !== me.id);
          const person = otherId ? await data.getProfile(otherId) : null;
          return person ? { conversationId: conversation.id, person } : null;
        }),
      );
      if (!cancelled) setContacts(found.filter((c): c is Contact => c !== null));
    })().catch(() => {
      if (!cancelled) setError("Δεν φορτώθηκαν οι συζητήσεις σου. Ανανέωσε τη σελίδα για να ξαναδοκιμάσεις.");
    });
    return () => {
      cancelled = true;
    };
  }, [me.id]);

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
        <p role="alert" className="rounded-xl border-2 border-(--danger) bg-(--danger-bg) p-4 text-lg">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      )}

      <section aria-labelledby="people-title" className="flex flex-col gap-4">
        <h2 id="people-title" className="text-2xl font-bold">
          Με ποιον θες να μιλήσεις;
        </h2>
        {contacts === null && !error && <p role="status">Φόρτωση…</p>}
        {contacts?.length === 0 && (
          <p className="text-lg">Δεν έχεις ακόμα συζήτηση με κανέναν.</p>
        )}
        <ul className="flex flex-col gap-3">
          {contacts?.map(({ conversationId, person }) => (
            <li key={conversationId} className="flex flex-col gap-2 rounded-xl border-2 border-(--line) p-4">
              <h3 className="text-xl font-semibold">{person.displayName}</h3>
              <p>{person.communicationSummary}</p>
              <Link
                href={`/live/${encodeURIComponent(conversationId)}`}
                className={`${button.primary(large)} self-start`}
              >
                Ξεκίνα ζωντανή συζήτηση με {person.displayName}
              </Link>
            </li>
          ))}
        </ul>
        {contacts !== null && (
          <p className="text-lg">
            Για να μιλήσεις με κάποιον καινούργιο, πρώτα κάνε like στο προφίλ του. Όταν σου κάνει κι εκείνος, ανοίγει η
            συζήτηση.{" "}
            <Link href="/discover" className={`${button.secondary(large)} mt-2 inline-flex`}>
              Πήγαινε στην Ανακάλυψη
            </Link>
          </p>
        )}
      </section>
    </>
  );
}
