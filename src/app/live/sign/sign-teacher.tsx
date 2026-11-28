"use client";

/**
 * «Δίδαξε νοήματα στη Γέφυρα» (contract §3.7). Ιδιοκτησία: `ai-bridge`.
 *
 * Τίμια: η Γέφυρα αναγνωρίζει ΜΟΝΟ τα νοήματα που της δείχνεις εδώ, όχι όλη την ΕΝΓ. Ιδανικά τα δείχνει
 * Κωφός χρήστης της ΕΝΓ. Τα δείγματα (αριθμοί, όχι βίντεο) μένουν σε αυτή τη συσκευή.
 *
 * Ροή: διαλέγεις νόημα → «Πάρε 3 δείγματα» → κάνεις το νόημα και κατεβάζεις τα χέρια, 3 φορές →
 * «Δοκίμασε»: κάθε νόημα που κάνεις λέει τι αναγνωρίστηκε, ή «Δεν το αναγνώρισα» (ποτέ μάντεμα).
 */

import Link from "next/link";
import { useId, useState, useSyncExternalStore } from "react";
import { recognize, SUGGESTED_GLOSSES, type SignEntry } from "@/features/bridge/sign/engine";
import { useSignCamera } from "@/features/bridge/sign/use-sign-camera";
import { addSample, loadVocabulary, removeGloss, saveVocabulary } from "@/features/bridge/sign/vocabulary";
import { SignCameraView } from "../_components/sign-camera-view";
import { button } from "../_components/ui";

const SAMPLES_PER_SIGN = 3;

const noopSubscribe = () => () => {};

/** Το λεξιλόγιο είναι στο localStorage: η οθόνη αποδίδεται μόνο στον browser (όχι hydration mismatch). */
export function SignTeacher() {
  const isClient = useSyncExternalStore(noopSubscribe, () => true, () => false);
  return isClient ? (
    <Teacher />
  ) : (
    <p role="status" className="p-6">
      Φόρτωση…
    </p>
  );
}

function Teacher() {
  const selectId = useId();
  const customId = useId();
  const [cameraOn, setCameraOn] = useState(false);
  const [source, setSource] = useState<"camera" | "screen">("camera");
  const [vocabulary, setVocabulary] = useState<SignEntry[]>(loadVocabulary);
  const [gloss, setGloss] = useState(SUGGESTED_GLOSSES[0]);
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState<"teach" | "test">("teach");
  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState("");

  const target = (custom.trim() || gloss).toLocaleUpperCase("el");

  const cam = useSignCamera({
    active: cameraOn,
    source,
    onSegment: (sequence) => {
      if (mode === "teach" && remaining > 0) {
        const next = addSample(vocabulary, target, sequence);
        setVocabulary(next);
        saveVocabulary(next);
        const left = remaining - 1;
        setRemaining(left);
        const count = next.find((e) => e.gloss === target)?.samples.length ?? 0;
        setMessage(
          left > 0
            ? `Κράτησα δείγμα ${count} για «${target}». Κάν' το άλλη μία φορά.`
            : `Έτοιμο: «${target}» με ${count} δείγματα. Πάτα «Δοκίμασε» για να το ελέγξεις.`,
        );
        return;
      }
      if (mode === "test") {
        const result = recognize(sequence, vocabulary);
        setMessage(
          result.status === "recognized"
            ? `Αναγνωρίστηκε: «${result.gloss}».`
            : "Δεν το αναγνώρισα. Κάν' το ξανά, πιο καθαρά, ή δίδαξέ το με περισσότερα δείγματα.",
        );
      }
    },
  });

  function startSamples() {
    if (!cameraOn) setCameraOn(true);
    setMode("teach");
    setRemaining(SAMPLES_PER_SIGN);
    setMessage(`Κάνε το νόημα «${target}» και μετά κατέβασε τα χέρια. ${SAMPLES_PER_SIGN} φορές.`);
  }

  function erase(g: string) {
    const next = removeGloss(vocabulary, g);
    setVocabulary(next);
    saveVocabulary(next);
    setMessage(`Σβήστηκε το «${g}».`);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-extrabold">Δίδαξε νοήματα στη Γέφυρα</h1>
        <p className="text-lg">
          Η Γέφυρα αναγνωρίζει μόνο τα νοήματα που της δείχνεις εδώ, όχι όλη την Ελληνική Νοηματική Γλώσσα. Ιδανικά τα
          δείχνει ένας Κωφός χρήστης της ΕΝΓ. Τα δείγματα είναι σημεία των χεριών, όχι βίντεο, και μένουν σε αυτή τη
          συσκευή.
        </p>
      </div>

      <section aria-labelledby="source-title" className="flex flex-col gap-3 rounded-3xl bg-(--surface) p-4">
        <h2 id="source-title" className="text-2xl font-extrabold">
          Από πού θα μάθει
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            aria-pressed={cameraOn && source === "camera"}
            className={`${button.primary(true)} text-xl`}
            onClick={() => {
              setSource("camera");
              setCameraOn(true);
            }}
          >
            Από την κάμερα
          </button>
          <button
            type="button"
            aria-pressed={cameraOn && source === "screen"}
            className={`${button.secondary(true)} text-xl`}
            onClick={() => {
              setCameraOn(false);
              setSource("screen");
              requestAnimationFrame(() => setCameraOn(true));
            }}
          >
            Από καρτέλα (βίντεο)
          </button>
          {cameraOn ? (
            <button type="button" className={button.secondary(false)} onClick={() => setCameraOn(false)}>
              Κλείσε
            </button>
          ) : null}
        </div>
        <details className="text-lg">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold">Πώς μαθαίνει από βίντεο</summary>
          <ol className="mt-2 flex list-decimal flex-col gap-1 pl-6">
            <li>
              Άνοιξε σε άλλη καρτέλα ένα βίντεο ΕΝΓ, π.χ. από το κανάλι{" "}
              <a href="https://www.youtube.com/@noimatizoume" target="_blank" rel="noreferrer">
                Νοηματίζουμε<span className="sr-only"> (ανοίγει σε νέα καρτέλα)</span>
              </a>
              , και βάλ’ το στο σημείο του νοήματος.
            </li>
            <li>Εδώ πάτα «Από καρτέλα (βίντεο)» και διάλεξε εκείνη την καρτέλα.</li>
            <li>Διάλεξε το νόημα, πάτα «Πάρε 3 δείγματα» και παίξε το βίντεο (ή το ίδιο σημείο 3 φορές).</li>
            <li>Στο τέλος κάνε 1–2 δείγματα και εσύ από την κάμερα, για να αναγνωρίζει και τα δικά σου χέρια.</li>
          </ol>
          <p className="mt-2 text-base text-(--ink-2)">
            Δεν κατεβάζουμε και δεν αποθηκεύουμε το βίντεο. Αν δείξετε το αποτέλεσμα δημόσια, αναφέρετε την πηγή.
          </p>
        </details>
      </section>

      {cameraOn ? <SignCameraView {...cam} mirrored={source === "camera"} /> : null}

      {/* Τα αποτελέσματα ανακοινώνονται (όχι κάθε κίνηση των χεριών). */}
      <p role="status" className="min-h-8 rounded-xl bg-(--surface) p-3 text-lg font-bold">
        {message}
      </p>

      <section aria-labelledby="teach-title" className="flex flex-col gap-3 rounded-3xl bg-(--surface) p-4">
        <h2 id="teach-title" className="text-2xl font-extrabold">
          Νέο νόημα
        </h2>
        <div className="flex flex-col gap-1">
          <label htmlFor={selectId} className="font-bold">
            Ποιο νόημα θα δείξεις;
          </label>
          <select
            id={selectId}
            value={gloss}
            onChange={(e) => setGloss(e.target.value)}
            className="min-h-11 rounded-xl border-2 border-(--line) bg-(--surface) px-3 text-lg"
          >
            {SUGGESTED_GLOSSES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={customId} className="font-bold">
            Ή γράψε άλλο νόημα (προαιρετικό)
          </label>
          <input
            id={customId}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            maxLength={30}
            className="min-h-11 rounded-xl border-2 border-(--line) bg-(--surface) px-3 text-lg"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={button.primary(false)} onClick={startSamples}>
            Πάρε {SAMPLES_PER_SIGN} δείγματα για «{target}»
          </button>
          <button
            type="button"
            aria-pressed={mode === "test"}
            className={button.secondary(false)}
            onClick={() => {
              if (!cameraOn) setCameraOn(true);
              setRemaining(0);
              setMode(mode === "test" ? "teach" : "test");
              setMessage(
                mode === "test"
                  ? ""
                  : vocabulary.length === 0
                    ? "Δίδαξε πρώτα τουλάχιστον ένα νόημα."
                    : "Κάνε ένα νόημα και κατέβασε τα χέρια: θα σου πω τι αναγνώρισα.",
              );
            }}
          >
            {mode === "test" ? "Σταμάτα τη δοκιμή" : "Δοκίμασε"}
          </button>
        </div>
      </section>

      <section aria-labelledby="vocab-title" className="flex flex-col gap-3">
        <h2 id="vocab-title" className="text-2xl font-extrabold">
          Το λεξιλόγιό σου ({vocabulary.length})
        </h2>
        {vocabulary.length === 0 ? (
          <p className="text-lg">Δεν έχεις διδάξει νοήματα ακόμα.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {vocabulary.map((e) => (
              <li key={e.gloss} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-(--surface) p-3">
                <span className="text-lg font-bold">
                  {e.gloss}{" "}
                  <span className="font-normal text-(--ink-2)">
                    · {e.samples.length} {e.samples.length === 1 ? "δείγμα" : "δείγματα"}
                    {e.samples.length < 2 ? " (πρόσθεσε κι άλλα για καλύτερη αναγνώριση)" : ""}
                  </span>
                </span>
                <button type="button" className={button.secondary(false)} onClick={() => erase(e.gloss)}>
                  Σβήσε<span className="sr-only"> το νόημα {e.gloss}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link href="/live" className={`${button.secondary(false)} self-start`}>
        Πίσω στη ζωντανή συζήτηση
      </Link>
    </div>
  );
}
