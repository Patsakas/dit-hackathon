"use client";

/**
 * Ανακάλυψη: ΛΙΣΤΑ (όχι χάρτης). Κάθε κάρτα δείχνει πώς επικοινωνεί κάποιος, ποτέ διάγνωση,
 * και μόνο την περιοχή του, ποτέ απόσταση σε μέτρα.
 */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toPerson, withPerson } from "@/components/greek";
import { Button } from "@/components/ui/button";
import { SendIcon, ShieldIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { data } from "@/features/data";
import type { PublicProfile } from "@/lib/types";

/** Διαχωριστικό που φαίνεται ως «·» και ακούγεται ως κόμμα. */
function Sep() {
  return (
    <>
      <span aria-hidden="true"> · </span>
      <span className="sr-only">, </span>
    </>
  );
}

export function DiscoverList() {
  const router = useRouter();
  const [people, setPeople] = useState<PublicProfile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    data
      .listDiscover()
      .then((list) => alive && setPeople(list))
      .catch(() => alive && setError("Δεν φορτώθηκε η λίστα."));
    return () => {
      alive = false;
    };
  }, []);

  async function message(person: PublicProfile) {
    setOpening(person.id);
    try {
      const conversation = await data.getOrCreateConversation(person.id);
      router.push(`/chat/${conversation.id}`);
    } catch {
      setOpening(null);
      setError(`Η συνομιλία ${withPerson(person)} δεν άνοιξε.`);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <PageTitle>Άτομα κοντά σου</PageTitle>
        <p className="text-lg text-ink-2">Βλέπεις πώς επικοινωνεί ο καθένας, όχι διάγνωση. Μόνο περιοχή, ποτέ απόσταση.</p>
      </div>

      {error ? (
        <ErrorNote title={error} action={<Button onClick={() => location.reload()}>Δοκίμασε ξανά</Button>}>
          Έλεγξε τη σύνδεσή σου.
        </ErrorNote>
      ) : null}

      {people === null && !error ? (
        <p role="status">Φόρτωση…</p>
      ) : people && people.length === 0 ? (
        <InfoNote title="Δεν υπάρχει κανείς ακόμα εδώ.">Ξαναδοκίμασε αργότερα.</InfoNote>
      ) : (
        <ul className="flex flex-col gap-4">
          {people?.map((person) => (
            <li key={person.id}>
              <article
                aria-labelledby={`person-${person.id}`}
                className="flex flex-col gap-3 rounded-3xl bg-surface p-4 sm:p-5 [border-width:var(--border-w)] border-solid border-line"
              >
                <h2 id={`person-${person.id}`} className="font-display text-2xl font-black">
                  {person.displayName}, {person.age}
                </h2>
                <p className="text-lg">
                  {person.area ? (
                    <>
                      <span className="font-semibold">{person.area}</span>
                      <Sep />
                    </>
                  ) : null}
                  <span>{person.communicationSummary}</span>
                </p>
                {person.bio ? <p className="text-ink-2">{person.bio}</p> : null}
                {person.interests.length > 0 ? (
                  <div>
                    <h3 className="sr-only">Ενδιαφέροντα</h3>
                    <ul className="flex flex-wrap gap-2">
                      {person.interests.map((interest) => (
                        <li
                          key={interest}
                          className="rounded-full bg-surface-2 px-3 py-1 text-sm font-semibold [border-width:var(--border-w)] border-solid border-line"
                        >
                          {interest}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {person.verified ? (
                  <p className="flex items-center gap-2 font-semibold text-success">
                    <ShieldIcon className="size-5" />
                    Επαληθευμένο προφίλ
                  </p>
                ) : null}
                <Button
                  variant="primary"
                  className="self-start"
                  onClick={() => message(person)}
                  busy={opening === person.id}
                >
                  <SendIcon className="size-5" />
                  {opening === person.id ? "Άνοιγμα συνομιλίας…" : `Στείλε μήνυμα ${toPerson(person)}`}
                </Button>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
