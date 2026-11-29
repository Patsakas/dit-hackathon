"use client";

/**
 * Like σε απάντηση (ή στο προφίλ), με προαιρετικό σχόλιο. Το σχόλιο γράφεται ή υπαγορεύεται,
 * και αν γίνει match είναι το ΠΡΩΤΟ μήνυμα της συνομιλίας (περνάει από τη Γέφυρα).
 * Τίποτα δεν στέλνεται χωρίς πάτημα· το κουμπί λέει ακριβώς τι θα γίνει.
 */

import { useEffect, useRef, useState } from "react";
import { toPerson } from "@/components/greek";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { MicIcon, StopIcon } from "@/components/ui/icons";
import { ErrorNote } from "@/components/ui/notice";
import { useDictation } from "@/components/use-dictation";
import { sendLike, type LikeResult } from "@/features/data";
import type { PublicProfile } from "@/lib/types";

export function LikeForm({
  person,
  answerId,
  onSent,
  onCancel,
  submitLabel,
}: {
  person: PublicProfile;
  answerId?: string;
  onSent(result: LikeResult): void;
  onCancel(): void;
  submitLabel?: string;
}) {
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const dictation = useDictation(setComment);

  useEffect(() => field.current?.focus(), []);

  async function submit() {
    if (sending) return;
    if (dictation.listening) dictation.stop();
    setSending(true);
    setError(null);
    try {
      const result = await sendLike(person.id, { answerId, comment: comment.trim() || undefined });
      onSent(result);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "Το like δεν στάλθηκε. Δοκίμασε ξανά.");
      setSending(false);
      field.current?.focus();
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-surface-2/60 p-3">
      <TextArea
        ref={field}
        label="Σχόλιο (προαιρετικό)"
        hint={`Αν κάνετε match, θα είναι το πρώτο σας μήνυμα. Το UNIFY θα το φέρει ${toPerson(person)} με τον τρόπο που καταλαβαίνει.`}
        value={comment}
        maxLength={500}
        rows={3}
        onChange={(e) => setComment(e.target.value)}
      />
      {dictation.listening ? (
        <p role="status" className="text-subheadline font-semibold">
          Σε ακούω… Πάτα «Σταμάτα» όταν τελειώσεις και έλεγξε το κείμενο.
        </p>
      ) : null}
      {dictation.error ? <ErrorNote title={dictation.error} /> : null}
      {error ? <ErrorNote title={error} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={submit} busy={sending}>
          {sending ? "Αποστολή…" : (submitLabel ?? `Στείλε like ${toPerson(person)}`)}
        </Button>
        {dictation.supported ? (
          <Button
            variant={dictation.listening ? "danger" : "accent"}
            aria-pressed={dictation.listening}
            onClick={() => (dictation.listening ? dictation.stop() : dictation.start(comment))}
          >
            {dictation.listening ? <StopIcon className="size-5" /> : <MicIcon className="size-5" />}
            {dictation.listening ? "Σταμάτα" : "Πες το σχόλιο"}
          </Button>
        ) : null}
        <Button onClick={onCancel}>Άκυρο</Button>
      </div>
    </div>
  );
}
