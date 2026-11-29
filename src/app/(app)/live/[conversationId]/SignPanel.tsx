"use client";

/**
 * Νοηματική στο live (contract §3.7, σενάρια L15–L18), στο ύφος της «Βιντεοκλήσης» του σχεδίου «Γέφυρα».
 * Ιδιοκτησία: `ai-bridge`.
 *
 *  1. Κάμερα → σημεία χεριών → νόημα (μόνο από το λεξιλόγιο που δίδαξε ο χρήστης). Ποτέ μάντεμα.
 *  2. Κάθε νόημα που αναγνωρίστηκε φεύγει ως partial caption (`via: "sign"`): ο άλλος το βλέπει ΜΟΝΟ οπτικά.
 *  3. «Φτιάξε πρόταση» → /api/ai/sign → «Πρόταση AI από νοήματα», που ο χρήστης ΔΙΟΡΘΩΝΕΙ ή ΕΠΙΒΕΒΑΙΩΝΕΙ.
 *  4. «Στείλε» → final caption: ο άλλος την ακούει ή τη διαβάζει, ανάλογα με το δικό του προφίλ.
 * Το βίντεο δεν φεύγει από τη συσκευή (Ι12). Στο δίκτυο και στο LLM πηγαίνουν μόνο λέξεις.
 */

import Link from "next/link";
import { useId, useState } from "react";
import { SparkleIcon } from "@/components/ui/icons";
import { signToSentence } from "@/features/bridge";
import { recognize, type SignEntry } from "@/features/bridge/sign/engine";
import { useSignCamera } from "@/features/bridge/sign/use-sign-camera";
import { loadVocabulary } from "@/features/bridge/sign/vocabulary";
import { SignCameraView } from "../_components/sign-camera-view";
import { button, focusRing } from "../_components/ui";

const MAX_GLOSSES = 12;

export function SignPanel({
  large,
  previous,
  onPartial,
  onSend,
}: {
  large: boolean;
  /** Το τελευταίο μήνυμα του άλλου: πλαίσιο για την πρόταση (μόνο κείμενο). */
  previous?: string;
  onPartial(gloss: string[]): void;
  onSend(text: string, gloss: string[]): void;
}) {
  const draftId = useId();
  const [on, setOn] = useState(false);
  const [vocabulary, setVocabulary] = useState<SignEntry[]>([]);
  const [gloss, setGloss] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [making, setMaking] = useState(false);
  const [proposal, setProposal] = useState<{ text: string; fromAi: boolean } | null>(null);

  const cam = useSignCamera({
    active: on && vocabulary.length > 0,
    onSegment: (sequence) => {
      if (proposal) return; // όσο ελέγχει την πρόταση, δεν προσθέτουμε νοήματα
      const result = recognize(sequence, vocabulary);
      if (result.status !== "recognized") {
        setNote("Δεν το αναγνώρισα. Κάν' το ξανά, ή γράψε.");
        return;
      }
      const next = [...gloss, result.gloss].slice(-MAX_GLOSSES);
      setGloss(next);
      setNote(`Αναγνωρίστηκε: ${result.gloss}`);
      onPartial(next);
    },
  });

  function open() {
    setVocabulary(loadVocabulary()); // και ό,τι δίδαξε σε άλλη καρτέλα
    setOn(true);
    setNote("");
  }

  function close() {
    if (gloss.length) onPartial([]); // να σβήσει και στον άλλον
    setOn(false);
    setGloss([]);
    setProposal(null);
    setNote("");
  }

  function undoLast() {
    const next = gloss.slice(0, -1);
    setGloss(next);
    onPartial(next);
    setNote(next.length ? "Σβήστηκε το τελευταίο νόημα." : "Σβήστηκαν τα νοήματα.");
  }

  async function makeSentence() {
    if (gloss.length === 0) {
      setNote("Κάνε πρώτα τουλάχιστον ένα νόημα.");
      return;
    }
    setMaking(true);
    const result = await signToSentence(gloss, previous);
    setMaking(false);
    setProposal(result);
    setNote("Έλεγξε την πρόταση. Μπορείς να τη διορθώσεις πριν τη στείλεις.");
  }

  function send() {
    const text = proposal?.text.trim() ?? "";
    if (!text) {
      setNote("Η πρόταση είναι κενή. Γράψε κάτι ή φτιάξε ξανά πρόταση.");
      return;
    }
    onSend(text, gloss);
    setGloss([]);
    setProposal(null);
    setNote(`Στάλθηκε: ${text}`);
  }

  return (
    <section aria-labelledby="sign-title" className="flex flex-col gap-3 rounded-3xl bg-(--surface) p-4">
      <h2 id="sign-title" className="text-xl font-bold">
        Νοηματική
      </h2>

      {!on ? (
        <div className="flex flex-col gap-2">
          <p className="text-lg">
            Κάνε νοήματα στην κάμερα: το UNIFY τα κάνει πρόταση, την ελέγχεις, και ο άλλος την ακούει ή τη διαβάζει.
          </p>
          <button type="button" className={`${button.primary(large)} self-start`} onClick={open}>
            Άνοιξε την κάμερα για νοηματική
          </button>
        </div>
      ) : vocabulary.length === 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-lg">
            Δεν έχεις διδάξει νοήματα ακόμα. Το UNIFY αναγνωρίζει μόνο όσα του δείξεις εσύ.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/live/sign" target="_blank" className={button.primary(large)}>
              Δίδαξε νοήματα<span className="sr-only"> (ανοίγει σε νέα καρτέλα)</span>
            </Link>
            <button type="button" className={button.secondary(large)} onClick={open}>
              Τα δίδαξα, ξαναδοκίμασε
            </button>
            <button type="button" className={button.secondary(large)} onClick={close}>
              Κλείσε
            </button>
          </div>
        </div>
      ) : (
        <>
          <SignCameraView {...cam}>
            {gloss.length > 0 ? (
              <p className="rounded-2xl bg-black/65 px-4 py-2 text-2xl font-extrabold tracking-wide">
                {gloss.join(" · ")}
              </p>
            ) : null}
          </SignCameraView>

          <p className="text-base text-(--ink-2)">
            Κάνε ένα νόημα και μετά κατέβασε τα χέρια ή κράτα τα ακίνητα για 1 δευτερόλεπτο, μετά το επόμενο. Αναγνωρίζονται μόνο τα {vocabulary.length} νοήματα
            που έχεις διδάξει.
          </p>

          {/* Αποτελέσματα αναγνώρισης: ανακοινώνονται, όχι κάθε κίνηση. */}
          <p role="status" className="min-h-7 text-lg font-semibold">
            {note}
          </p>

          {proposal ? (
            <div className="flex flex-col gap-2 rounded-2xl border-2 border-(--line) p-3">
              <label htmlFor={draftId} className="flex items-center gap-1.5 font-bold">
                <SparkleIcon className="size-5" />
                {proposal.fromAi ? "Πρόταση AI από νοήματα" : "Απλή σύνδεση των λέξεων (χωρίς AI)"}
              </label>
              <textarea
                id={draftId}
                value={proposal.text}
                onChange={(e) => setProposal({ ...proposal, text: e.target.value })}
                rows={2}
                className={`rounded-xl border-2 border-(--line) bg-(--surface) p-3 text-xl ${focusRing}`}
              />
              <div className="flex flex-wrap gap-3">
                <button type="button" className={`${button.primary(true)} text-xl`} onClick={send}>
                  Στείλε στη συζήτηση
                </button>
                <button type="button" className={button.secondary(large)} onClick={() => setProposal(null)}>
                  Πίσω στα νοήματα
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                aria-busy={making || undefined}
                className={button.primary(large)}
                onClick={makeSentence}
              >
                {making ? "Το UNIFY γράφει…" : "Φτιάξε πρόταση"}
              </button>
              {gloss.length > 0 ? (
                <button type="button" className={button.secondary(large)} onClick={undoLast}>
                  Σβήσε το τελευταίο νόημα
                </button>
              ) : null}
              <button type="button" className={button.secondary(large)} onClick={close}>
                Κλείσε την κάμερα
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
