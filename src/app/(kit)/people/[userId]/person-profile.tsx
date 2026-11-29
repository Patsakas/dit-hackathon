"use client";

/**
 * Το προφίλ ενός ατόμου: γνωριμία «πρώτα η κουβέντα» (όχι swipe, όχι πρώτα η φωτογραφία).
 * Σειρά ανάγνωσης: ποιος είναι και τι ψάχνει → αν σου έκανε like → οι απαντήσεις του (Άκου, Μου αρέσει)
 * → τι έχετε κοινό → πώς θα μιλήσετε μέσω της Γέφυρας → ενέργειες → ασφάλεια.
 *
 * Ασφάλεια: συνομιλία ΜΟΝΟ μετά από αμοιβαίο like (το επιβάλλει η βάση). Ιδιωτικότητα: μόνο το δημόσιο
 * προφίλ του άλλου· για την κατεύθυνση προς εμένα, οι ΔΙΚΕΣ μου ρυθμίσεις.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { thePerson, toPerson, withPerson } from "@/components/greek";
import { commonInterests } from "@/components/interests";
import { SafetyActions } from "@/components/safety-actions";
import { useAnnounce } from "@/components/ui/announcer";
import { Avatar } from "@/components/ui/avatar";
import { Button, ButtonLink } from "@/components/ui/button";
import { BackIcon, CheckIcon, LiveIcon, PlaceIcon, PlayIcon, SendIcon, ShieldIcon, StopIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle, SectionTitle } from "@/components/ui/page-title";
import { useSpeechQueue } from "@/components/use-speech-queue";
import { useAccessibility } from "@/features/accessibility/provider";
import {
  data,
  getDatingProfile,
  getLikeState,
  INTENTS,
  PROMPTS,
  type DatingProfile,
  type LikeResult,
  type LikeState,
  type PromptAnswer,
} from "@/features/data";
import type { PublicProfile, ReceiveFormat } from "@/lib/types";
import { LikeForm } from "./like-form";

/** «του» / «της» (κτητικό), «του/της» όταν δεν ξέρουμε φύλο. */
function possessive(p: Pick<PublicProfile, "gender">) {
  return p.gender === "Γυναίκα" ? "της" : p.gender === "Άνδρας" ? "του" : "του/της";
}

/** «εκείνη» / «εκείνος» (ονομαστική). */
function they(p: Pick<PublicProfile, "gender">) {
  return p.gender === "Γυναίκα" ? "εκείνη" : p.gender === "Άνδρας" ? "εκείνος" : "το άλλο άτομο";
}

const RECEIVE: Record<ReceiveFormat, string> = {
  text: "τα διαβάζεις",
  audio: "τα ακούς",
  both: "τα διαβάζεις και τα ακούς",
};

function Sep() {
  return (
    <>
      <span aria-hidden="true"> · </span>
      <span className="sr-only">, </span>
    </>
  );
}

/** Μία «διαδρομή» της Γέφυρας (όπως στο demo κλήσης): αποστολέας → Γέφυρα → παραλήπτης. */
function BridgeRoute({ title, steps }: { title: string; steps: { label: string; text: React.ReactNode }[] }) {
  return (
    <div className="card flex flex-col gap-3 p-4">
      <h3 className="text-headline font-semibold">{title}</h3>
      <ol className="flex flex-col gap-3">
        {steps.map((step, i) => (
          <li key={step.label} className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className={`grid size-8 shrink-0 place-items-center rounded-full text-subheadline font-bold ${
                i === 1 ? "bg-primary text-on-primary" : "bg-tint text-accent"
              }`}
            >
              {i + 1}
            </span>
            <p className="min-w-0 text-body">
              <span className="font-semibold">{step.label}:</span> {step.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

type Loaded = { person: PublicProfile; dating: DatingProfile; like: LikeState };

export function PersonProfile({ params }: { params: Promise<{ userId: string }> }) {
  const { userId: rawId } = use(params);
  const userId = decodeURIComponent(rawId);
  const { user, profile } = useAccessibility();
  const router = useRouter();
  const announce = useAnnounce();
  const speech = useSpeechQueue();
  const [loaded, setLoaded] = useState<Loaded | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  /** Ποια φόρμα like είναι ανοιχτή: id απάντησης, "profile" ή "back" (απάντηση σε like που πήρα). */
  const [liking, setLiking] = useState<string | null>(null);
  const [result, setResult] = useState<LikeResult | null>(null);
  const [opening, setOpening] = useState<"chat" | "live" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isMe = Boolean(user && user.id === userId);

  useEffect(() => {
    if (isMe) {
      router.replace("/profile");
      return;
    }
    let alive = true;
    (async () => {
      try {
        const person = await data.getProfile(userId);
        if (!person) {
          if (alive) setLoaded(null);
          return;
        }
        const [dating, like] = await Promise.all([getDatingProfile(userId), getLikeState(userId)]);
        if (alive) setLoaded({ person, dating, like });
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [userId, isMe, router, attempt]);

  function liked(res: LikeResult) {
    setLiking(null);
    setResult(res);
    setAttempt((n) => n + 1); // ανανέωση της κατάστασης (likedMe, conversationId)
    announce(res.matched ? "Κάνατε match. Η συνομιλία άνοιξε." : "Το like στάλθηκε.");
  }

  async function open(kind: "chat" | "live", person: PublicProfile, conversationId: string) {
    setOpening(kind);
    setError(null);
    try {
      router.push(kind === "chat" ? `/chat/${conversationId}` : `/live/${conversationId}`);
    } catch {
      setOpening(null);
      setError(`Η συνομιλία ${withPerson(person)} δεν άνοιξε.`);
    }
  }

  const back = (
    <Link href="/discover" className="target flex items-center gap-0.5 self-start rounded-lg pr-2 text-body text-accent no-underline">
      <BackIcon className="size-6" />
      Γνωριμίες
    </Link>
  );

  if (isMe) return null;

  if (loadError) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-4 sm:py-6">
        {back}
        <ErrorNote
          title="Το προφίλ δεν φορτώθηκε."
          action={
            <Button
              onClick={() => {
                setLoadError(false);
                setAttempt((n) => n + 1);
              }}
            >
              Δοκίμασε ξανά
            </Button>
          }
        >
          Έλεγξε τη σύνδεσή σου.
        </ErrorNote>
      </div>
    );
  }

  if (loaded === undefined) {
    return (
      <p role="status" className="p-6 text-body text-ink-2">
        Φόρτωση προφίλ…
      </p>
    );
  }

  // Δεν λέμε ΓΙΑΤΙ (π.χ. αποκλεισμός ή κρυφό προφίλ): μόνο ότι δεν είναι διαθέσιμο.
  if (loaded === null) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-4 sm:py-6">
        {back}
        <PageTitle className="px-1">Το προφίλ δεν είναι διαθέσιμο</PageTitle>
        <InfoNote title="Αυτό το άτομο δεν εμφανίζεται πια στα Άτομα.">Δες ποιοι άλλοι είναι κοντά σου.</InfoNote>
        <ButtonLink href="/discover" variant="primary" className="self-start">
          Πίσω στις Γνωριμίες
        </ButtonLink>
      </div>
    );
  }

  const { person, dating, like } = loaded;
  const matchedId = like.conversationId;
  const common = commonInterests(user?.interests ?? [], person.interests);
  const commonSet = new Set(common);
  const prefs = profile?.prefs;
  const his = possessive(person);
  const intents = INTENTS.filter((i) => dating.intents.includes(i.id)).map((i) => i.label);

  function listen(answer: PromptAnswer) {
    if (speech.speakingId === answer.id) return speech.stop();
    speech.playNow({ id: answer.id, text: answer.text, voiceId: person.voiceId, url: answer.audioUrl });
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-4 sm:py-6">
      {back}

      {/* Ποιος είναι και τι ψάχνει */}
      <header className="flex flex-col items-center gap-2 text-center">
        <Avatar name={person.displayName} tone="primary" className="size-20 text-large-title" />
        <PageTitle>
          {person.displayName}, {person.age}
        </PageTitle>
        <p className="text-body text-ink-2">
          {person.area ? <span className="font-semibold text-ink">{person.area}</span> : null}
          {person.area && person.verified ? <Sep /> : null}
          {person.verified ? (
            <span className="inline-flex items-center gap-1 font-semibold text-success">
              <ShieldIcon className="size-4" />
              Επαληθευμένο προφίλ
            </span>
          ) : null}
        </p>
        {intents.length > 0 ? (
          <p className="text-body">
            <span className="font-semibold">Ψάχνει:</span> {intents.join(" · ")}
          </p>
        ) : null}
      </header>

      {/* Αποτέλεσμα like / match */}
      {result ? (
        result.matched && result.conversationId ? (
          <InfoNote
            title="Κάνατε match! Η συνομιλία άνοιξε."
            action={
              <ButtonLink href={`/chat/${result.conversationId}`} variant="primary">
                <SendIcon className="size-5" />
                Πήγαινε στη συνομιλία {withPerson(person)}
              </ButtonLink>
            }
          >
            Τα σχόλιά σας είναι ήδη τα πρώτα μηνύματα.
          </InfoNote>
        ) : (
          <InfoNote title="Το like στάλθηκε.">
            Αν σου κάνει κι {they(person)} like, θα ανοίξει η συνομιλία. Μέχρι τότε κανείς δεν μπορεί να σου γράψει.
          </InfoNote>
        )
      ) : null}

      {/* Μου έκανε like (και δεν έχουμε ακόμα match) */}
      {like.likedMe && !matchedId ? (
        <section aria-labelledby="liked-me-title" className="card flex flex-col gap-3 p-4">
          <h2 id="liked-me-title" className="text-headline font-semibold">
            {person.displayName}: σου έκανε like
          </h2>
          {like.likedMe.answer ? (
            <p className="text-subheadline text-ink-2">
              Στην απάντησή σου «{PROMPTS[like.likedMe.answer.promptId]}» {like.likedMe.answer.text}
            </p>
          ) : null}
          {like.likedMe.comment ? (
            <p className="text-body">
              <span className="font-semibold">Έγραψε:</span> «{like.likedMe.comment}»
            </p>
          ) : null}
          {liking === "back" ? (
            <LikeForm
              person={person}
              onSent={liked}
              onCancel={() => setLiking(null)}
              submitLabel={`Κάνε match ${withPerson(person)}`}
            />
          ) : (
            <Button variant="primary" className="self-start" onClick={() => setLiking("back")}>
              Κάνε κι εσύ like (match)
            </Button>
          )}
        </section>
      ) : null}

      {/* Πώς επικοινωνεί: ό,τι ο ίδιος επέλεξε να δείξει, ποτέ διάγνωση */}
      <section aria-labelledby="how-title" className="flex flex-col gap-2">
        <SectionTitle id="how-title">Πώς επικοινωνεί</SectionTitle>
        <div className="card flex flex-col gap-2 p-4">
          <p className="text-body">{person.communicationSummary}</p>
          {person.disabilityNote ? (
            <p className="text-subheadline text-ink-2">
              <span className="font-semibold text-ink">Με δικά {his} λόγια:</span> «{person.disabilityNote}»
            </p>
          ) : null}
          {person.bio ? <p className="text-body">{person.bio}</p> : null}
        </div>
      </section>

      {/* Οι απαντήσεις του: πρώτα η κουβέντα */}
      <section aria-labelledby="answers-title" className="flex flex-col gap-3">
        <SectionTitle id="answers-title">Οι απαντήσεις {his}</SectionTitle>
        {dating.answers.length === 0 ? (
          <p className="px-1 text-body text-ink-2">Δεν έχει απαντήσει ακόμα σε ερωτήσεις.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {dating.answers.map((answer) => (
              <li key={answer.id}>
                <article aria-labelledby={`q-${answer.id}`} className="card flex flex-col gap-3 p-4">
                  <h3 id={`q-${answer.id}`} className="text-subheadline font-semibold text-ink-2">
                    {PROMPTS[answer.promptId]}
                  </h3>
                  <p className="text-title3">{answer.text}</p>
                  {answer.kind === "voice" ? (
                    <p className="text-footnote text-ink-2">
                      Το είπε με φωνή · <span className="font-semibold">Μεταγραφή φωνής</span>
                    </p>
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" aria-pressed={speech.speakingId === answer.id} onClick={() => listen(answer)}>
                      {speech.speakingId === answer.id ? <StopIcon className="size-5" /> : <PlayIcon className="size-5" />}
                      {speech.speakingId === answer.id ? "Σταμάτα" : "Άκου"}
                      <span className="sr-only">
                        {" "}
                        {answer.audioUrl ? `την αληθινή φωνή ${his}` : `με τη φωνή που έχει διαλέξει (συνθετική)`}
                      </span>
                    </Button>
                    {!matchedId && !like.iLiked && liking !== answer.id ? (
                      <Button variant="accent" onClick={() => setLiking(answer.id)}>
                        <CheckIcon className="size-5" />
                        Μου αρέσει<span className="sr-only"> η απάντηση «{PROMPTS[answer.promptId]}»</span>
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-footnote text-ink-2">
                    {answer.audioUrl ? "Αληθινή ηχογράφηση." : "Ακούγεται με συνθετική φωνή."}
                  </p>
                  {liking === answer.id ? (
                    <LikeForm person={person} answerId={answer.id} onSent={liked} onCancel={() => setLiking(null)} />
                  ) : null}
                </article>
              </li>
            ))}
          </ul>
        )}
        {!matchedId && !like.iLiked ? (
          liking === "profile" ? (
            <LikeForm person={person} onSent={liked} onCancel={() => setLiking(null)} />
          ) : (
            <Button className="self-start" onClick={() => setLiking("profile")}>
              Μου αρέσει το προφίλ {his}
            </Button>
          )
        ) : null}
        {like.iLiked && !matchedId && !result ? (
          <p className="px-1 text-body">
            Έχεις ήδη κάνει like. Αν σου κάνει κι {they(person)}, θα ανοίξει η συνομιλία.
          </p>
        ) : null}
      </section>

      {/* Ενδιαφέροντα, με τα κοινά σημειωμένα (με ✓ και κείμενο, όχι μόνο χρώμα) */}
      <section aria-labelledby="interests-title" className="flex flex-col gap-2">
        <SectionTitle id="interests-title">Ενδιαφέροντα</SectionTitle>
        <div className="card flex flex-col gap-3 p-4">
          <p className="text-body">
            {common.length === 0
              ? "Δεν έχετε ακόμα κοινό ενδιαφέρον."
              : common.length === 1
                ? `Έχετε 1 κοινό ενδιαφέρον: ${common[0]}.`
                : `Έχετε ${common.length} κοινά ενδιαφέροντα: ${common.join(", ")}.`}
            {user && user.interests.length === 0 ? (
              <>
                {" "}
                <Link href="/profile" className="font-semibold text-accent">
                  Πρόσθεσε τα δικά σου ενδιαφέροντα
                </Link>
              </>
            ) : null}
          </p>
          {person.interests.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {person.interests.map((interest) => {
                const shared = commonSet.has(interest);
                return (
                  <li
                    key={interest}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-footnote font-medium ${
                      shared ? "bg-tint font-semibold text-accent" : "bg-surface-2 text-ink"
                    }`}
                  >
                    {shared ? <CheckIcon className="size-4" /> : null}
                    {interest}
                    {shared ? <span className="sr-only"> (κοινό)</span> : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-subheadline text-ink-2">Δεν έχει προσθέσει ακόμα ενδιαφέροντα.</p>
          )}
        </div>
      </section>

      {/* Μέσω του UNIFY: πώς φτάνει το μήνυμα από τον έναν στον άλλον */}
      <section aria-labelledby="bridge-title" className="flex flex-col gap-3">
        <SectionTitle id="bridge-title">Πώς θα μιλήσετε</SectionTitle>
        <p className="px-1 text-subheadline text-ink-2">
          Κανείς δεν χρειάζεται να αλλάξει τον τρόπο του. Κάθε μήνυμα φτάνει στον άλλον με τον τρόπο που καταλαβαίνει.
        </p>
        <BridgeRoute
          title={`Από εσένα ${toPerson(person)}`}
          steps={[
            {
              label: "Εσύ",
              text:
                prefs?.sendMode === "voice"
                  ? "μιλάς, και ακούς τη μεταγραφή πριν τη στείλεις."
                  : "γράφεις, ή διαλέγεις μια «Πρόταση AI».",
            },
            { label: "UNIFY", text: "το μετατρέπει στη συσκευή του άλλου, με τις δικές του ρυθμίσεις." },
            { label: person.displayName, text: "το λαμβάνει με τον τρόπο που έχει διαλέξει: γραπτά, ως φωνή ή και τα δύο." },
          ]}
        />
        <BridgeRoute
          title={`Από ${thePerson(person)} σε εσένα`}
          steps={[
            { label: person.displayName, text: `στέλνει όπως επικοινωνεί: ${person.communicationSummary}.` },
            { label: "UNIFY", text: "το μετατρέπει στη δική σου συσκευή." },
            {
              label: "Εσύ",
              text: prefs ? (
                <>
                  {prefs.receiveText === prefs.receiveVoice
                    ? `ό,τι σου στέλνει, γραπτά ή φωνητικά, ${RECEIVE[prefs.receiveText]}.`
                    : `τα γραπτά ${his} ${RECEIVE[prefs.receiveText]}, τα φωνητικά ${his} ${RECEIVE[prefs.receiveVoice]}.`}{" "}
                  <Link href="/settings" className="font-semibold text-accent">
                    Άλλαξε πώς λαμβάνεις
                  </Link>
                </>
              ) : (
                <>
                  τα λαμβάνεις όπως ορίσεις.{" "}
                  <Link href="/onboarding" className="font-semibold text-accent">
                    Πες μας πώς θες να λαμβάνεις
                  </Link>
                </>
              ),
            },
          ]}
        />
        <p className="px-1 text-footnote text-ink-2">
          Οι ρυθμίσεις επικοινωνίας μένουν ιδιωτικές: κανείς από τους δύο δεν βλέπει τις ρυθμίσεις του άλλου.
        </p>
      </section>

      {/* Ενέργειες: συνομιλία μόνο μετά από match */}
      <section aria-labelledby="actions-title" className="flex flex-col gap-3">
        <SectionTitle id="actions-title">{matchedId ? "Συνομιλία" : "Πριν από τη συνομιλία"}</SectionTitle>
        {error ? <ErrorNote title={error}>Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.</ErrorNote> : null}
        {matchedId ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button variant="primary" onClick={() => open("chat", person, matchedId)} busy={opening === "chat"}>
              <SendIcon className="size-5" />
              {opening === "chat" ? "Άνοιγμα συνομιλίας…" : `Στείλε μήνυμα ${toPerson(person)}`}
            </Button>
            <Button variant="accent" onClick={() => open("live", person, matchedId)} busy={opening === "live"}>
              <LiveIcon className="size-5" />
              {opening === "live" ? "Άνοιγμα…" : `Ζωντανή συζήτηση ${withPerson(person)}`}
            </Button>
            <ButtonLink href={`/places?with=${encodeURIComponent(person.id)}`}>
              <PlaceIcon className="size-5" />
              Μέρη που ταιριάζουν και στους δύο
            </ButtonLink>
          </div>
        ) : (
          <p className="px-1 text-body">
            Η συνομιλία ανοίγει όταν κάνετε like ο ένας στον άλλον. Έτσι κανείς δεν σου γράφει αν δεν το θέλεις.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <SafetyActions other={person} />
        </div>
      </section>
    </div>
  );
}
