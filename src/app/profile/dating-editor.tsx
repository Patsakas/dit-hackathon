"use client";

/**
 * «Γνωριμίες» στο προφίλ μου: τι ψάχνω (πρόθεση) και έως 3 απαντήσεις σε ερωτήσεις.
 * Κάθε απάντηση γράφεται ή λέγεται με φωνή: κρατάμε την αληθινή φωνή, και τη μεταγραφή την
 * ΕΠΙΒΕΒΑΙΩΝΕΙ ο χρήστης πριν την αποθήκευση (έξοδος AI, με ετικέτα).
 */

import { useEffect, useId, useRef, useState } from "react";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { MicIcon, StopIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { SectionTitle } from "@/components/ui/page-title";
import { useDictation } from "@/components/use-dictation";
import {
  deleteMyAnswer,
  getMyDatingProfile,
  INTENTS,
  MAX_ANSWERS,
  PROMPT_IDS,
  PROMPTS,
  saveMyAnswer,
  saveMyIntents,
  uploadAnswerAudio,
  type Intent,
  type PromptAnswer,
  type PromptId,
} from "@/features/data";

const SLOTS = [1, 2, 3] as const;

function IntentsEditor({ initial }: { initial: Intent[] }) {
  const announce = useAnnounce();
  const [intents, setIntents] = useState<Intent[]>(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  function toggle(id: Intent) {
    setStatus("idle");
    setIntents((list) => (list.includes(id) ? list.filter((i) => i !== id) : [...list, id]));
  }

  async function save() {
    setStatus("saving");
    try {
      await saveMyIntents(intents);
      setStatus("saved");
      announce("Η πρόθεση αποθηκεύτηκε.");
    } catch {
      setStatus("error");
    }
  }

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 px-1 text-subheadline font-semibold">Τι ψάχνεις;</legend>
      <ul className="list-group">
        {INTENTS.map((intent) => (
          <li key={intent.id}>
            <label className="target ring-within flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-surface-2/50">
              <input
                type="checkbox"
                checked={intents.includes(intent.id)}
                onChange={() => toggle(intent.id)}
                className="mt-1 size-5 shrink-0 accent-[var(--primary)]"
              />
              <span className="flex min-w-0 flex-col">
                <span className="text-body font-semibold">{intent.label}</span>
                <span className="text-subheadline text-ink-2">{intent.description}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {status === "error" ? <ErrorNote title="Η πρόθεση δεν αποθηκεύτηκε.">Έλεγξε τη σύνδεσή σου και πάτα ξανά.</ErrorNote> : null}
      {status === "saved" ? <InfoNote title="Αποθηκεύτηκε." /> : null}
      <Button onClick={save} busy={status === "saving"} className="self-start">
        {status === "saving" ? "Αποθήκευση…" : "Αποθήκευση πρόθεσης"}
      </Button>
    </fieldset>
  );
}

function AnswerSlot({
  position,
  answer,
  taken,
  onSaved,
  onDeleted,
}: {
  position: 1 | 2 | 3;
  answer?: PromptAnswer;
  /** Ερωτήσεις που έχουν ήδη απαντηθεί σε άλλες θέσεις. */
  taken: PromptId[];
  onSaved(answer: PromptAnswer): void;
  onDeleted(position: 1 | 2 | 3): void;
}) {
  const id = useId();
  const announce = useAnnounce();
  const free = PROMPT_IDS.filter((p) => !taken.includes(p));
  const [promptId, setPromptId] = useState<PromptId>(answer?.promptId ?? free[0] ?? PROMPT_IDS[0]);
  const [text, setText] = useState(answer?.text ?? "");
  const [kind, setKind] = useState<"text" | "voice">(answer?.kind ?? "text");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const dictation = useDictation(setText, { recordAudio: true });

  function startVoice() {
    setKind("voice");
    setError(null);
    dictation.start(text);
    announce("Σε ακούω. Πάτα «Σταμάτα» όταν τελειώσεις.");
  }

  async function save() {
    if (dictation.listening) dictation.stop();
    if (!text.trim()) {
      setError("Γράψε ή πες την απάντησή σου πριν την αποθηκεύσεις.");
      field.current?.focus();
      return;
    }
    setStatus("saving");
    setError(null);
    try {
      // Η αληθινή φωνή: αν το upload αποτύχει, αποθηκεύεται μόνο το κείμενο (ακούγεται με TTS).
      let audioUrl: string | undefined;
      const blob = dictation.audio.current;
      if (kind === "voice" && blob) audioUrl = await uploadAnswerAudio(blob).catch(() => undefined);
      const saved = await saveMyAnswer({ position, promptId, kind, text, audioUrl });
      dictation.reset();
      setStatus("saved");
      onSaved(saved);
      announce(`Η απάντηση «${PROMPTS[promptId]}» αποθηκεύτηκε.`);
    } catch (e) {
      setStatus("idle");
      setError(e instanceof Error && e.message ? e.message : "Η απάντηση δεν αποθηκεύτηκε. Δοκίμασε ξανά.");
    }
  }

  async function remove() {
    try {
      await deleteMyAnswer(position);
      setText("");
      setKind("text");
      setStatus("idle");
      onDeleted(position);
      announce("Η απάντηση σβήστηκε.");
    } catch {
      setError("Η απάντηση δεν σβήστηκε. Δοκίμασε ξανά.");
    }
  }

  return (
    <div className="card flex flex-col gap-3 p-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-prompt`} className="px-1 text-subheadline font-semibold">
          Ερώτηση {position}
        </label>
        <select
          id={`${id}-prompt`}
          value={promptId}
          onChange={(e) => {
            setPromptId(e.target.value as PromptId);
            setStatus("idle");
          }}
          className="target w-full rounded-xl bg-surface px-4 py-3 text-body text-ink [border-width:var(--border-w)] border-solid border-line"
        >
          {PROMPT_IDS.filter((p) => p === promptId || !taken.includes(p)).map((p) => (
            <option key={p} value={p}>
              {PROMPTS[p]}
            </option>
          ))}
        </select>
      </div>
      <TextArea
        ref={field}
        label={`Η απάντησή σου στο «${PROMPTS[promptId]}»`}
        hint={
          kind === "voice"
            ? "Μεταγραφή φωνής: έλεγξέ τη και διόρθωσέ τη πριν την αποθήκευση. Οι άλλοι θα ακούν και την αληθινή σου φωνή."
            : "Έως 300 χαρακτήρες. Μπορείς και να την πεις με φωνή."
        }
        value={text}
        maxLength={300}
        rows={3}
        onChange={(e) => {
          setText(e.target.value);
          setStatus("idle");
        }}
      />
      {dictation.listening ? (
        <p role="status" className="text-subheadline font-semibold">
          Σε ακούω…
        </p>
      ) : null}
      {dictation.error ? <ErrorNote title={dictation.error} /> : null}
      {error ? <ErrorNote title={error} /> : null}
      {status === "saved" ? <InfoNote title="Αποθηκεύτηκε." /> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={save} busy={status === "saving"}>
          {status === "saving" ? "Αποθήκευση…" : "Αποθήκευση απάντησης"}
          <span className="sr-only"> {position}</span>
        </Button>
        {dictation.supported ? (
          <Button
            variant={dictation.listening ? "danger" : "accent"}
            aria-pressed={dictation.listening}
            onClick={() => (dictation.listening ? dictation.stop() : startVoice())}
          >
            {dictation.listening ? <StopIcon className="size-5" /> : <MicIcon className="size-5" />}
            {dictation.listening ? "Σταμάτα" : "Πες την με φωνή"}
          </Button>
        ) : null}
        {answer ? (
          <Button variant="quiet" onClick={remove}>
            Σβήσε την απάντηση<span className="sr-only"> {position}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function DatingEditor() {
  const [state, setState] = useState<{ intents: Intent[]; answers: PromptAnswer[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    getMyDatingProfile()
      .then((d) => alive && setState(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section aria-labelledby="dating-title" className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <SectionTitle id="dating-title">Γνωριμίες</SectionTitle>
        <p className="px-1 text-subheadline text-ink-2">
          Πρώτα η κουβέντα: οι άλλοι βλέπουν τις απαντήσεις σου και μπορούν να κάνουν like σε μία, με σχόλιο. Η
          συνομιλία ανοίγει μόνο αν κάνετε like ο ένας στον άλλον.
        </p>
      </div>
      {failed ? <ErrorNote title="Οι γνωριμίες δεν φορτώθηκαν.">Έλεγξε τη σύνδεσή σου και άνοιξε ξανά τη σελίδα.</ErrorNote> : null}
      {!state && !failed ? (
        <p role="status" className="px-1 text-ink-2">
          Φόρτωση…
        </p>
      ) : null}
      {state ? (
        <>
          <IntentsEditor initial={state.intents} />
          <div className="flex flex-col gap-3">
            <h3 className="px-1 text-subheadline font-semibold">Οι απαντήσεις σου (έως {MAX_ANSWERS})</h3>
            {SLOTS.map((position) => {
              const answer = state.answers.find((a) => a.position === position);
              const taken = state.answers.filter((a) => a.position !== position).map((a) => a.promptId);
              return (
                <AnswerSlot
                  key={`${position}-${answer?.id ?? "new"}`}
                  position={position}
                  answer={answer}
                  taken={taken}
                  onSaved={(saved) =>
                    setState((s) =>
                      s ? { ...s, answers: [...s.answers.filter((a) => a.position !== saved.position), saved] } : s,
                    )
                  }
                  onDeleted={(pos) => setState((s) => (s ? { ...s, answers: s.answers.filter((a) => a.position !== pos) } : s))}
                />
              );
            })}
          </div>
        </>
      ) : null}
    </section>
  );
}
