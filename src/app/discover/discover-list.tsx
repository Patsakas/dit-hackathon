"use client";

/**
 * Γνωριμίες (σχέδιο «Γέφυρα»): κάρτες με «Πάσο · Μου αρέσει · Πες γεια».
 * Προσαρμογές στους κανόνες μας: ΛΙΣΤΑ με κουμπιά, όχι στοίβα με swipe· πρώτα η κουβέντα (μια απάντηση
 * του ατόμου) και πώς επικοινωνεί, όχι η φωτογραφία (contract §3.6)· μόνο περιοχή, ποτέ απόσταση·
 * καθόλου φίλτρο αναπηρίας. «Πες γεια» = like με σχόλιο «Γεια σου!». Η συνομιλία ανοίγει μόνο με match.
 */

import { useEffect, useState } from "react";
import { personNominative, thePerson, toPerson } from "@/components/greek";
import { commonInterests } from "@/components/interests";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { CheckIcon, CloseIcon, HeartIcon, MicIcon, SendIcon, ShieldCheckIcon, SignIcon, SparkleIcon } from "@/components/ui/icons";
import { useAnnounce } from "@/components/ui/announcer";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  data,
  getDatingProfile,
  INTENTS,
  listLikesForMe,
  PROMPTS,
  sendLike,
  type DatingProfile,
  type IncomingLike,
} from "@/features/data";
import type { PublicProfile } from "@/lib/types";

const withPersonText = (person: PublicProfile) => `με ${thePerson(person)}`;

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
  const announce = useAnnounce();
  /** Ό,τι έγινε σε κάθε κάρτα: like / γεια / match / πάσο, ή λάθος. */
  const [outcome, setOutcome] = useState<Record<string, { kind: "liked" | "hi" | "matched" | "passed" | "error"; conversationId?: string }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function like(person: PublicProfile, hi: boolean) {
    setBusyId(person.id);
    try {
      const result = await sendLike(person.id, hi ? { comment: "Γεια σου!" } : undefined);
      const kind = result.matched ? "matched" : hi ? "hi" : "liked";
      setOutcome((o) => ({ ...o, [person.id]: { kind, conversationId: result.conversationId } }));
      announce(
        result.matched
          ? `Κάνατε match ${withPersonText(person)}. Η συνομιλία άνοιξε.`
          : hi
            ? `Έστειλες «Γεια σου!» ${toPerson(person)}.`
            : `Σου αρέσει ${personNominative(person)}.`,
      );
    } catch {
      setOutcome((o) => ({ ...o, [person.id]: { kind: "error" } }));
    } finally {
      setBusyId(null);
    }
  }

  function pass(person: PublicProfile) {
    setOutcome((o) => ({ ...o, [person.id]: { kind: "passed" } }));
    announce(`Έκρυψες ${thePerson(person)} από τη λίστα.`);
  }

  function undoPass(person: PublicProfile) {
    setOutcome((o) => {
      const next = { ...o };
      delete next[person.id];
      return next;
    });
  }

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
        <PageTitle>Γνωριμίες</PageTitle>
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
            const done = outcome[person.id];
            if (done?.kind === "passed") {
              return (
                <li key={person.id} className="card flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                  <p className="text-body text-ink-2">Έκρυψες {thePerson(person)} από τη λίστα.</p>
                  <Button variant="quiet" onClick={() => undoPass(person)}>
                    Αναίρεση<span className="sr-only">: δείξε ξανά {thePerson(person)}</span>
                  </Button>
                </li>
              );
            }
            const tags = person.communicationSummary.split(" · ").filter(Boolean);
            return (
              <li key={person.id}>
                <article
                  aria-labelledby={`person-${person.id}`}
                  className="card flex flex-col gap-4 rounded-3xl p-5 shadow-[var(--shadow-card)]"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <Avatar name={person.displayName} tone="primary" className="size-14 text-title2" />
                    <div className="flex min-w-0 flex-col">
                      <h2 id={`person-${person.id}`} className="text-title2 font-extrabold">
                        {person.displayName}, {person.age}
                      </h2>
                      {person.area ? <p className="text-subheadline font-semibold text-ink-2">{person.area}</p> : null}
                    </div>
                    {person.verified ? (
                      <p className="ml-auto flex items-center gap-1 rounded-full bg-tint px-3 py-1 text-footnote font-bold text-accent">
                        <ShieldCheckIcon className="size-4" />
                        Επαληθευμένο
                      </p>
                    ) : null}
                  </div>

                  {first ? (
                    <figure className="flex flex-col gap-1 rounded-2xl bg-surface-2 p-4">
                      <figcaption className="text-footnote font-bold text-ink-2">{PROMPTS[first.promptId]}</figcaption>
                      <blockquote className="text-body font-medium">{first.text}</blockquote>
                    </figure>
                  ) : null}

                  <ul aria-label="Πώς επικοινωνεί" className="flex flex-wrap gap-2">
                    {tags.map((tag) => {
                      const Icon = /νοηματ/i.test(tag) ? SignIcon : /φων|μιλ|ακού/i.test(tag) ? MicIcon : null;
                      return (
                        <li
                          key={tag}
                          className="flex items-center gap-1.5 rounded-full border-[length:var(--border-w)] border-line bg-surface px-3 py-1.5 text-subheadline font-semibold"
                        >
                          {Icon ? <Icon className="size-4 text-accent" /> : null}
                          {tag}
                        </li>
                      );
                    })}
                  </ul>

                  {intents.length > 0 ? (
                    <p className="text-subheadline">
                      <span className="font-bold">Ψάχνει:</span> {intents.join(" · ")}
                    </p>
                  ) : null}
                  {common.length > 0 ? (
                    <p className="flex items-center gap-1 text-subheadline font-bold text-accent">
                      <CheckIcon className="size-4" />
                      Κοινά: {common.join(", ")}
                    </p>
                  ) : null}

                  {done && done.kind !== "error" ? (
                    <div role="status" className="flex flex-col gap-2 rounded-2xl bg-tint p-3">
                      <p className="text-body font-bold">
                        {done.kind === "matched"
                          ? "Κάνατε match! Η συνομιλία άνοιξε."
                          : done.kind === "hi"
                            ? `Έστειλες «Γεια σου!». Αν σου κάνει like κι ${personNominative(person)}, ανοίγει η συνομιλία.`
                            : `Σου αρέσει. Αν σου κάνει like κι ${personNominative(person)}, ανοίγει η συνομιλία.`}
                      </p>
                      {done.kind === "matched" && done.conversationId ? (
                        <ButtonLink href={`/chat/${done.conversationId}`} variant="primary" className="self-start">
                          <SendIcon className="size-5" />
                          Πήγαινε στη συνομιλία
                        </ButtonLink>
                      ) : null}
                    </div>
                  ) : null}
                  {done?.kind === "error" ? (
                    <ErrorNote title="Το like δεν στάλθηκε.">Έλεγξε τη σύνδεσή σου και πάτα ξανά.</ErrorNote>
                  ) : null}

                  {/* «Πάσο · Μου αρέσει · Πες γεια», όπως στο σχέδιο: κουμπιά, όχι swipe. */}
                  {!done || done.kind === "error" ? (
                    <div className="grid grid-cols-3 items-end gap-2">
                      <Button variant="quiet" onClick={() => pass(person)} className="flex-col gap-1 py-1 text-footnote">
                        <span className="grid size-14 place-items-center rounded-full border-2 border-line bg-surface text-ink">
                          <CloseIcon className="size-7" />
                        </span>
                        Πάσο<span className="sr-only">: κρύψε {thePerson(person)}</span>
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() => like(person, false)}
                        busy={busyId === person.id}
                        className="flex-col gap-1 py-1 text-footnote"
                      >
                        <span className="grid size-18 place-items-center rounded-full bg-cta text-on-cta shadow-[var(--shadow-cta)]">
                          <HeartIcon className="size-9" />
                        </span>
                        Μου αρέσει<span className="sr-only">: {person.displayName}</span>
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() => like(person, true)}
                        className="flex-col gap-1 py-1 text-footnote"
                      >
                        <span className="grid size-14 place-items-center rounded-full bg-primary text-on-primary">
                          <SparkleIcon className="size-7" />
                        </span>
                        Πες γεια<span className="sr-only"> {toPerson(person)}</span>
                      </Button>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href={profileHref(person)} variant="secondary" className="rounded-full">
                      Δες το προφίλ<span className="sr-only">: {person.displayName}</span>
                    </ButtonLink>
                    {conversationId ? (
                      <ButtonLink href={`/chat/${conversationId}`} variant="accent" className="rounded-full">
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
