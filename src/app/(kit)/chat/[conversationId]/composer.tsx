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
import { Button as KitButton, IconButton } from "@/gefyra/components/Button";
import { Icon } from "@/gefyra/components/Icon";
import { bridge, describeSpeechError } from "@/features/bridge";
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
  /** «Νοηματική»: ανοίγει την κάμερα νοημάτων (όπως στο UI kit). */
  onSign?(): void;
  signOpen?: boolean;
};

export function Composer({ other, sendMode, suggestions, initialDraft, onSend, onSign, signOpen = false }: Props) {
  const announce = useAnnounce();
  // Το μικρόφωνο ανοίγει μόνο σε https ή localhost. Στο κινητό μέσω http://192.168.x.x: γραπτά.
  const secure = typeof window === "undefined" || window.isSecureContext;
  const canListen = bridge.isListeningSupported() && secure;
  const [mode] = useState<"text" | "voice">(sendMode === "voice" && canListen ? "voice" : "text");
  // Το Composer εμφανίζεται αφού φορτώσει η συνομιλία, οπότε το initialDraft είναι ήδη γνωστό.
  const [draft, setDraft] = useState(initialDraft ?? "");
  const [fromVoice, setFromVoice] = useState(false);
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(
    sendMode === "voice" && !canListen
      ? secure
        ? "Η αναγνώριση ομιλίας δεν υποστηρίζεται σε αυτόν τον browser. Δοκίμασε Chrome ή Edge, ή γράψε το μήνυμα."
        : "Το μικρόφωνο ανοίγει μόνο από ασφαλή σύνδεση (https ή localhost). Εδώ γράψε το μήνυμα."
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
        onError: (e) => setError(describeSpeechError(e)),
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

  const hasText = draft.trim().length > 0;

  // Όπως ο Composer του UI kit: πεδίο · «Νοηματική» · μεγάλο μικρόφωνο (χωρίς κείμενο) ή «Αποστολή» (με κείμενο).
  return (
    <section aria-labelledby="composer-title" style={{ position: "sticky", bottom: 0, zIndex: 5 }}>
      <h2 id="composer-title" className="gf-sr-only">
        Νέο μήνυμα {recipient}
      </h2>

      {suggestions.length > 0 ? (
        <div style={{ background: "var(--gf-white)", borderTop: "1px solid var(--gf-border)", paddingTop: 10 }}>
          <p className="gf-note" style={{ justifyContent: "flex-start", padding: "0 16px" }}>
            <Icon name="sparkle" size={16} />
            <span>Προτάσεις AI · τίποτα δεν στέλνεται χωρίς εσένα</span>
          </p>
          <ul className="gf-chips" style={{ paddingTop: 8, paddingBottom: 4 }}>
            {suggestions.map((s) => (
              <li key={s}>
                <button type="button" className="gf-chip" onClick={() => applySuggestion(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {listening || error || (fromVoice && hasText) ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: "10px 16px 0",
            background: "var(--gf-white)",
          }}
        >
          {listening ? (
            <p className="gf-note" role="status">
              <span className="gf-live-dot" aria-hidden="true" />
              <span>Σε ακούω… πάτα ξανά το κόκκινο κουμπί για να σταματήσεις.</span>
            </p>
          ) : null}
          {error ? (
            <p className="gf-note gf-note--strong" role="alert" id="composer-error">
              <Icon name="shieldAlert" size={18} />
              <span>{error}</span>
            </p>
          ) : null}
          {fromVoice && hasText && !listening ? (
            <KitButton variant="outline" size="md" icon="play" onClick={() => void bridge.speak(draft)}>
              Άκου τι θα σταλεί
            </KitButton>
          ) : null}
        </div>
      ) : null}

      <form
        className="gf-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="composer-input" className="gf-sr-only">
          {fromVoice ? "Τι θα σταλεί (μπορείς να το διορθώσεις)" : `Μήνυμα ${recipient}`}
        </label>
        <textarea
          ref={textarea}
          id="composer-input"
          className="gf-input"
          rows={1}
          placeholder="Γράψε…"
          value={draft}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "composer-error" : undefined}
          style={{ paddingTop: 15, resize: "none", lineHeight: 1.4 }}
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
          enterKeyHint="send"
        />
        {onSign ? (
          <button type="button" className="gf-sign-btn" onClick={onSign} aria-expanded={signOpen}>
            <Icon name="hand" size={24} />
            <span>Νοηματική</span>
          </button>
        ) : null}
        {hasText && !listening ? (
          <IconButton type="submit" label={sending ? "Αποστολή…" : `Στείλε ${recipient}`} icon="send" variant="violet" size={64} iconSize={26} aria-busy={sending || undefined} />
        ) : canListen ? (
          <IconButton
            label={listening ? "Σταμάτα την ηχογράφηση" : "Μίλα"}
            icon={listening ? "stop" : "mic"}
            variant={listening ? "danger" : "accent"}
            size={64}
            iconSize={28}
            aria-pressed={listening}
            onClick={listening ? stopListening : startListening}
          />
        ) : (
          <IconButton type="submit" label={`Στείλε ${recipient}`} icon="send" variant="violet" size={64} iconSize={26} />
        )}
      </form>
    </section>
  );
}
