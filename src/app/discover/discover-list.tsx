"use client";

/**
 * Ανακάλυψη: ΛΙΣΤΑ με κουμπιά (όχι χάρτης, όχι swipe). Κάθε κάρτα δείχνει πρώτα την κουβέντα
 * (μια απάντηση του ατόμου) και πώς επικοινωνεί, ποτέ διάγνωση· μόνο περιοχή, ποτέ απόσταση.
 * Καθόλου φίλτρο αναπηρίας. Η συνομιλία ανοίγει μόνο μετά από αμοιβαίο like (match).
 */

import { useEffect, useState } from "react";
import { commonInterests } from "@/components/interests";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { CheckIcon, SendIcon, ShieldIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  data,
  getDatingProfile,
  INTENTS,
  listLikesForMe,
  PROMPTS,
  type DatingProfile,
  type IncomingLike,
} from "@/features/data";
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

const profileHref = (person: PublicProfile) => `/people/${encodeURIComponent(person.id)}`;

interface Row {
  person: PublicProfile;
  dating: DatingProfile | null;
  conversationId: string | null;
}

export function DiscoverList() {
  const { user } = useAccessibility();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [likes, setLikes] = useState<IncomingLike[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [people, conversations, incoming] = await Promise.all([
          data.listDiscover(),
          data.listConversations(),
          listLikesForMe().catch(() => [] as IncomingLike[]),
        ]);
        // Η πρώτη απάντηση κάθε ατόμου. Αν αποτύχει για κάποιον, η κάρτα μένει χωρίς αυτήν.
        const dating = await Promise.all(people.map((p) => getDatingProfile(p.id).catch(() => null)));
        if (!alive) return;
        setLikes(incoming);
        setRows(
          people.map((person, i) => ({
            person,
            dating: dating[i],
            conversationId: conversations.find((c) => c.memberIds.includes(person.id))?.id ?? null,
          })),
        );
      } catch {
        if (alive) setError("Δεν φορτώθηκε η λίστα.");
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-1 px-1">
        <PageTitle>Άτομα κοντά σου</PageTitle>
        <p className="text-body text-ink-2">
          Πρώτα η κουβέντα: δες τι απαντά ο καθένας και πώς επικοινωνεί. Μόνο περιοχή, ποτέ απόσταση.
        </p>
      </div>

      {error ? (
        <ErrorNote
          title={error}
          action={
            <Button
              onClick={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            >
              Δοκίμασε ξανά
            </Button>
          }
        >
          Έλεγξε τη σύνδεσή σου.
        </ErrorNote>
      ) : null}

      {likes.length > 0 ? (
        <section aria-labelledby="likes-title" className="flex flex-col gap-2">
          <SectionTitle id="likes-title">Σου έκαναν like ({likes.length})</SectionTitle>
          <ul className="list-group">
            {likes.map((like) => (
              <li key={like.from.id} className="flex flex-col gap-2 px-4 py-3">
                <p className="text-body">
                  <span className="font-semibold">{like.from.displayName}</span>
                  {like.answer ? <> στην απάντησή σου «{PROMPTS[like.answer.promptId]}»</> : " στο προφίλ σου"}
                  {like.comment ? (
                    <>
                      : <q>{like.comment}</q>
                    </>
                  ) : null}
                </p>
                <ButtonLink href={profileHref(like.from)} variant="accent" className="self-start">
                  Δες το προφίλ και απάντησε<span className="sr-only">: {like.from.displayName}</span>
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {rows === null && !error ? (
        <p role="status" className="px-1 text-ink-2">
          Φόρτωση…
        </p>
      ) : rows && rows.length === 0 ? (
        <InfoNote title="Δεν υπάρχει κανείς ακόμα εδώ.">Ξαναδοκίμασε αργότερα.</InfoNote>
      ) : (
        <ul className="flex flex-col gap-4">
          {rows?.map(({ person, dating, conversationId }) => {
            const first = dating?.answers[0];
            const intents = INTENTS.filter((i) => dating?.intents.includes(i.id)).map((i) => i.label);
            const common = commonInterests(user?.interests ?? [], person.interests);
            return (
              <li key={person.id}>
                <article aria-labelledby={`person-${person.id}`} className="card flex flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar name={person.displayName} className="size-12 text-title3" />
                    <div className="flex min-w-0 flex-col">
                      <h2 id={`person-${person.id}`} className="text-title3 font-semibold">
                        {person.displayName}, {person.age}
                      </h2>
                      {person.verified ? (
                        <p className="flex items-center gap-1 text-subheadline font-semibold text-success">
                          <ShieldIcon className="size-4" />
                          <span className="min-w-0">Επαληθευμένο προφίλ</span>
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-body">
                    {person.area ? (
                      <>
                        <span className="font-semibold">{person.area}</span>
                        <Sep />
                      </>
                    ) : null}
                    <span>{person.communicationSummary}</span>
                  </p>
                  {intents.length > 0 ? (
                    <p className="text-subheadline">
                      <span className="font-semibold">Ψάχνει:</span> {intents.join(" · ")}
                    </p>
                  ) : null}
                  {first ? (
                    <figure className="flex flex-col gap-1 rounded-xl bg-surface-2/60 p-3">
                      <figcaption className="text-footnote font-semibold text-ink-2">{PROMPTS[first.promptId]}</figcaption>
                      <blockquote className="text-body">{first.text}</blockquote>
                    </figure>
                  ) : null}
                  {common.length > 0 ? (
                    <p className="flex items-center gap-1 text-subheadline font-semibold text-accent">
                      <CheckIcon className="size-4" />
                      Κοινά: {common.join(", ")}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href={profileHref(person)} variant="primary">
                      Δες το προφίλ<span className="sr-only">: {person.displayName}</span>
                    </ButtonLink>
                    {conversationId ? (
                      <ButtonLink href={`/chat/${conversationId}`}>
                        <SendIcon className="size-5" />
                        Συνομιλία<span className="sr-only">: {person.displayName}</span>
                      </ButtonLink>
                    ) : null}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
