"use client";

/**
 * Αποστολή μηνύματος, όπως στέλνει ο χρήστης (prefs.sendMode), με δυνατότητα αλλαγής ανά πάσα στιγμή.
 *
 *  - Γραπτά: πεδίο με label, Enter = αποστολή, Shift+Enter = νέα γραμμή.
 *  - Φωνή: ΠΑΤΗΜΑ για έναρξη, ΠΑΤΗΜΑ για τέλος (όχι κράτημα). Η μεταγραφή γεμίζει το πεδίο,
 *    ο χρήστης την ελέγχει (ή την ακούει) και μετά «Αποστολή» (kind: "voice", με ηχογράφηση αν υπάρχει).
 *  - Προτάσεις AI: γεμίζουν το πεδίο, ΠΟΤΕ δεν στέλνουν μόνες τους.
 *  - Κανένα κουμπί δεν απενεργοποιείται: κενή αποστολή → εξήγηση.
 */

import { useEffect, useRef, useState } from "react";
import { toPerson } from "@/components/greek";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/fields";
import { MicIcon, PlayIcon, SendIcon, SparkleIcon, StopIcon } from "@/components/ui/icons";
import { bridge } from "@/features/bridge";
import type { ListenHandle } from "@/lib/contracts";
import type { AccessibilityPreferences, PublicProfile } from "@/lib/types";

type Props = {
  other: PublicProfile | null;
  sendMode: AccessibilityPreferences["sendMode"];
  suggestions: string[];
  /** Κείμενο που μπαίνει στο πεδίο (π.χ. πρόταση χώρου). Ο χρήστης το ελέγχει και το στέλνει ο ίδιος. */
  initialDraft?: string | null;
  /** null = στάλθηκε, string = μήνυμα λάθους για τον χρήστη. */
  onSend(text: string, kind: "text" | "voice", audio?: Blob): Promise<string | null>;
};

function micErrorMessage(error: Error): string {
  const code = error.message.toLowerCase();
  if (code.includes("not-allowed") || code.includes("service-not-allowed")) {
    return "Δεν έχεις δώσει άδεια για το μικρόφωνο. Επίτρεψέ το από τις ρυθμίσεις του browser, ή γράψε το μήνυμα.";
  }
  if (code.includes("υποστηρίζεται")) return error.message;
  return "Δεν ακούσαμε τίποτα. Πάτα ξανά το μικρόφωνο και μίλα, ή γράψε το μήνυμα.";
}

export function Composer({ other, sendMode, suggestions, initialDraft, onSend }: Props) {
  const announce = useAnnounce();
  const canListen = bridge.isListeningSupported();
  const [mode, setMode] = useState<"text" | "voice">(sendMode === "voice" && canListen ? "voice" : "text");
  // Το Composer εμφανίζεται αφού φορτώσει η συνομιλία, οπότε το initialDraft είναι ήδη γνωστό.
  const [draft, setDraft] = useState(initialDraft ?? "");
  const [fromVoice, setFromVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(
    sendMode === "voice" && !canListen
      ? "Η αναγνώριση ομιλίας δεν υποστηρίζεται σε αυτόν τον browser. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα."
      : null,
  );
  const handle = useRef<ListenHandle | null>(null);
  const finals = useRef<string[]>([]);
  const audio = useRef<Blob | undefined>(undefined);
  const textarea = useRef<HTMLTextAreaElement>(null);

  const recipient = other ? toPerson(other) : "";

  useEffect(() => {
    if (!initialDraft) return;
    textarea.current?.focus();
    announce("Η πρόταση μπήκε στο πεδίο. Έλεγξέ την και πάτα «Στείλε».");
  }, [initialDraft, announce]);

  function startListening() {
    setError(null);
    finals.current = draft.trim() ? [draft.trim()] : [];
    audio.current = undefined;
    handle.current = bridge.listen(
      {
        onPartial: (partial) => setDraft([...finals.current, partial].join(" ")),
        onFinal: (text) => {
          finals.current.push(text);
          setDraft(finals.current.join(" "));
        },
        onAudio: (blob) => {
          audio.current = blob;
        },
        onError: (e) => setError(micErrorMessage(e)),
        onEnd: () => {
          handle.current = null;
          setListening(false);
        },
      },
      { continuous: true, recordAudio: true },
    );
    setListening(true);
    setFromVoice(true);
    announce("Σε ακούω. Πάτα ξανά το κουμπί για να σταματήσεις.");
  }

  function stopListening() {
    handle.current?.stop();
    setListening(false);
    announce("Σταμάτησε η ηχογράφηση. Έλεγξε το κείμενο και πάτα Αποστολή.");
  }

  async function submit() {
    if (listening) stopListening();
    const text = draft.trim();
    if (!text) {
      setError(
        mode === "voice"
          ? "Το μήνυμα είναι κενό. Πάτα το μικρόφωνο και μίλα, ή γράψε κάτι."
          : "Το μήνυμα είναι κενό. Γράψε κάτι πριν την αποστολή.",
      );
      textarea.current?.focus();
      return;
    }
    setSending(true);
    const failure = await onSend(text, fromVoice ? "voice" : "text", fromVoice ? audio.current : undefined);
    setSending(false);
    if (failure) {
      setError(failure);
      return;
    }
    setDraft("");
    setError(null);
    setFromVoice(false);
    finals.current = [];
    audio.current = undefined;
  }

  function applySuggestion(text: string) {
    setDraft(text);
    setFromVoice(false);
    setError(null);
    textarea.current?.focus();
    announce("Η πρόταση μπήκε στο πεδίο. Έλεγξέ την και πάτα Αποστολή.");
  }

  function switchMode() {
    if (listening) stopListening();
    const next = mode === "voice" ? "text" : "voice";
    setMode(next);
    setError(null);
    announce(next === "voice" ? "Τώρα στέλνεις μιλώντας." : "Τώρα στέλνεις γράφοντας.");
  }

  const micButton = (big: boolean) => (
    <Button
      variant={listening ? "danger" : "cta"}
      onClick={listening ? stopListening : startListening}
      className={big ? "min-h-16 w-full rounded-full text-title3" : "size-14 shrink-0 rounded-full p-0!"}
    >
      {listening ? <StopIcon className={big ? "size-7" : "size-6"} /> : <MicIcon className={big ? "size-7" : "size-7"} />}
      {big ? (
        listening ? "Σταμάτα την ηχογράφηση" : draft ? "Πάτα και συνέχισε να μιλάς" : "Πάτα και μίλα"
      ) : (
        <span className="sr-only">{listening ? "Σταμάτα την ηχογράφηση" : "Μίλα αντί να γράψεις"}</span>
      )}
    </Button>
  );

  return (
    <section aria-labelledby="composer-title" className="card flex flex-col gap-3 p-3 shadow-[var(--shadow-card)] sm:p-4">
      <h2 id="composer-title" className="sr-only">
        Νέο μήνυμα
      </h2>

      {suggestions.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="flex flex-wrap items-center gap-x-1.5 px-1 text-footnote font-bold text-ink-2">
            <SparkleIcon className="size-4 text-accent" />
            Προτάσεις AI
            <span className="font-medium">· τίποτα δεν στέλνεται χωρίς εσένα</span>
          </h3>
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <li key={s}>
                <Button variant="accent" onClick={() => applySuggestion(s)} className="rounded-full py-2 text-subheadline">
                  {s}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Όσοι στέλνουν με φωνή: μεγάλο μικρόφωνο πρώτα. Οι υπόλοιποι: το μικρόφωνο δίπλα στο πεδίο. */}
      {mode === "voice" ? micButton(true) : null}
      {listening ? (
        <p className="flex items-center justify-center gap-2 text-subheadline font-bold">
          <span aria-hidden="true" className="size-2.5 animate-pulse rounded-full bg-danger" />
          Ηχογράφηση…
        </p>
      ) : null}

      <div className="flex items-end gap-2">
        <TextArea
          ref={textarea}
          label={fromVoice ? "Τι θα σταλεί (μπορείς να το διορθώσεις)" : `Μήνυμα ${recipient}`}
          hint="Enter: αποστολή · Shift + Enter: νέα γραμμή"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void submit();
            }
          }}
          error={error ?? undefined}
          rows={1}
          placeholder="Γράψε…"
          className="min-h-14 rounded-3xl"
          wrapperClassName="min-w-0 flex-1"
        />
        {mode === "text" && canListen ? micButton(false) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={submit} busy={sending} className="rounded-full shadow-[var(--shadow-primary)]">
          <SendIcon className="size-5" />
          {sending ? "Αποστολή…" : "Στείλε"}
        </Button>
        {fromVoice && draft.trim() ? (
          <Button onClick={() => void bridge.speak(draft)} className="rounded-full">
            <PlayIcon className="size-5" />
            Άκου τι θα σταλεί
          </Button>
        ) : null}
        {mode === "voice" ? (
          <Button variant="quiet" onClick={switchMode} className="ml-auto">
            Γράψε αντί να μιλήσεις
          </Button>
        ) : null}
      </div>
    </section>
  );
}
