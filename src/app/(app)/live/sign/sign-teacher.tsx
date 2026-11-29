"use client";

/**
 * «Δίδαξε νοήματα στη Γέφυρα» (contract §3.7). Ιδιοκτησία: `ai-bridge`.
 *
 * Τίμια: η Γέφυρα αναγνωρίζει ΜΟΝΟ τα νοήματα που της δείχνεις εδώ, όχι όλη την ΕΝΓ. Ιδανικά τα δείχνει
 * Κωφός χρήστης της ΕΝΓ. Τα δείγματα (αριθμοί, όχι βίντεο) μένουν σε αυτή τη συσκευή.
 *
 * Ροή: διαλέγεις νόημα → «Πρόσθεσε στο λεξιλόγιο» → 3-2-1 → 8″ εγγραφή (το νόημα ξανά και ξανά) → «Stop!» →
 * «Δοκίμασε»: κάθε νόημα που κάνεις λέει τι αναγνωρίστηκε, ή «Δεν το αναγνώρισα» (ποτέ μάντεμα).
 */

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import {
  calibrate,
  extractSamples,
  recognize,
  SUGGESTED_GLOSSES,
  type HandFrame,
  type SignEntry,
} from "@/features/bridge/sign/engine";
import { useSignCamera } from "@/features/bridge/sign/use-sign-camera";
import { addSample, loadVocabulary, removeGloss, saveVocabulary } from "@/features/bridge/sign/vocabulary";
import { playCue } from "../_components/cue";
import { SignCameraView } from "../_components/sign-camera-view";
import { button } from "../_components/ui";

/** Πόσα δευτερόλεπτα γράφει το «Πρόσθεσε στο λεξιλόγιο» (ο χρήστης κάνει το νόημα ξανά και ξανά). */
const RECORD_SECONDS = 8;

const noopSubscribe = () => () => {};

/** Το λεξιλόγιο είναι στο localStorage: η οθόνη αποδίδεται μόνο στον browser (όχι hydration mismatch). */
export function SignTeacher() {
  const isClient = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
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
  const [message, setMessage] = useState("");
  /** Εγγραφή με χρόνο: αντίστροφη μέτρηση 3-2-1, μετά RECORD_SECONDS εγγραφή, μετά «Stop!». */
  const [phase, setPhase] = useState<"idle" | "countdown" | "recording" | "stopped">("idle");
  const [count, setCount] = useState(0);
  const frames = useRef<{ frame: HandFrame | null; now: number }[]>([]);
  const timers = useRef<number[]>([]);
  const recordingFor = useRef("");
  const cameraBox = useRef<HTMLDivElement>(null);

  const target = (custom.trim() || gloss).toLocaleUpperCase("el");

  const cam = useSignCamera({
    active: cameraOn,
    source,
    onFrame: (frame, now) => {
      if (phase === "recording") frames.current.push({ frame, now });
    },
    onSegment: (sequence) => {
      if (mode !== "test" || phase !== "idle") return;
      const threshold = calibrate(vocabulary);
      const result = recognize(sequence, vocabulary, threshold);
      // Λέμε και ΓΙΑΤΙ: πόσο κοντά ήταν στο πιο όμοιο νόημα (100% = ίδιο, κάτω από το όριο = όχι).
      const match = (d?: number) => (d === undefined ? 0 : Math.max(0, Math.round((1 - d / (threshold * 2)) * 100)));
      const needed = match(threshold);
      setMessage(
        result.status === "recognized"
          ? `Αναγνωρίστηκε: «${result.gloss}» (ομοιότητα ${match(result.distance)}%).`
          : result.best
            ? `Δεν το αναγνώρισα. Πιο κοντά ήταν το «${result.best}» (ομοιότητα ${match(result.distance)}%, χρειάζεται τουλάχιστον ${needed}%). Κάν' το όπως στα δείγματα, ή πρόσθεσε 1–2 δείγματα ακόμα.`
            : "Δεν το αναγνώρισα: το λεξιλόγιο είναι άδειο. Δίδαξε πρώτα ένα νόημα.",
      );
    },
  });

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  /** «Πρόσθεσε στο λεξιλόγιο»: 3-2-1, εγγραφή RECORD_SECONDS, «Stop!», και κάθε επανάληψη γίνεται δείγμα. */
  function startRecording() {
    if (phase === "countdown" || phase === "recording") return;
    if (!cameraOn) setCameraOn(true);
    clearTimers();
    setMode("teach");
    recordingFor.current = target;
    // Στο κινητό η κάμερα είναι πάνω από το κουμπί: τη φέρνουμε στην οθόνη για να φαίνεται το 3-2-1.
    requestAnimationFrame(() =>
      cameraBox.current?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      }),
    );
    setPhase("countdown");
    setCount(3);
    setMessage(`Ετοιμάσου: «${target}». Η εγγραφή ξεκινά σε 3…`);
    playCue();
    timers.current.push(
      window.setTimeout(() => {
        setCount(2);
        playCue();
      }, 1000),
      window.setTimeout(() => {
        setCount(1);
        playCue();
      }, 2000),
      window.setTimeout(() => {
        frames.current = [];
        setPhase("recording");
        setCount(RECORD_SECONDS);
        setMessage(
          `Γράφω! Κάνε το νόημα «${recordingFor.current}» ξανά και ξανά, με μια μικρή παύση ανάμεσα, για ${RECORD_SECONDS} δευτερόλεπτα.`,
        );
        playCue();
        for (let i = 1; i < RECORD_SECONDS; i++) {
          timers.current.push(window.setTimeout(() => setCount(RECORD_SECONDS - i), i * 1000));
        }
        timers.current.push(window.setTimeout(() => stopRecording(), RECORD_SECONDS * 1000));
      }, 3000),
    );
  }

  function stopRecording() {
    clearTimers();
    playCue();
    setPhase("stopped");
    const samples = extractSamples(frames.current);
    frames.current = [];
    const g = recordingFor.current;
    if (samples.length === 0) {
      setMessage(
        `Stop! Δεν είδα το νόημα «${g}»: τα χέρια δεν φάνηκαν αρκετά. Κάθισε πιο πίσω, με καλό φως, και πάτα ξανά «Πρόσθεσε στο λεξιλόγιο».`,
      );
    } else {
      let next = vocabulary;
      for (const sample of samples) next = addSample(next, g, sample);
      setVocabulary(next);
      saveVocabulary(next);
      const total = next.find((e) => e.gloss === g)?.samples.length ?? samples.length;
      setMessage(
        `Stop! Κράτησα ${samples.length} ${samples.length === 1 ? "δείγμα" : "δείγματα"} για «${g}» (σύνολο ${total}). ` +
          (total < 3 ? "Πρόσθεσε άλλη μία εγγραφή για καλύτερη αναγνώριση." : "Πάτα «Δοκίμασε» για να το ελέγξεις."),
      );
    }
    timers.current.push(window.setTimeout(() => setPhase("idle"), 1500));
  }

  function erase(g: string) {
    const next = removeGloss(vocabulary, g);
    setVocabulary(next);
    saveVocabulary(next);
    setMessage(`Σβήστηκε το «${g}».`);
  }

  const busy = phase === "countdown" || phase === "recording";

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
                Νοηματίζουμε
                <span className="sr-only"> (ανοίγει σε νέα καρτέλα)</span>
              </a>
              , και βάλ’ το στο σημείο του νοήματος.
            </li>
            <li>Εδώ πάτα «Από καρτέλα (βίντεο)» και διάλεξε εκείνη την καρτέλα.</li>
            <li>Διάλεξε το νόημα, πάτα «Πρόσθεσε στο λεξιλόγιο» και παίξε το βίντεο μετά το 3-2-1.</li>
            <li>Στο τέλος κάνε 1–2 δείγματα και εσύ από την κάμερα, για να αναγνωρίζει και τα δικά σου χέρια.</li>
          </ol>
          <p className="mt-2 text-base text-(--ink-2)">
            Δεν κατεβάζουμε και δεν αποθηκεύουμε το βίντεο. Αν δείξετε το αποτέλεσμα δημόσια, αναφέρετε την πηγή.
          </p>
        </details>
      </section>

      {cameraOn ? (
        <div ref={cameraBox}>
          <SignCameraView {...cam} mirrored={source === "camera"}>
            {/* 3-2-1 / χρόνος / Stop!: μεγάλα, πάνω στο βίντεο (οπτικά για όσους δεν ακούνε τον ήχο). */}
            {phase !== "idle" ? (
              <div aria-hidden="true" className="absolute inset-0 grid place-items-center bg-black/25">
                <div className="flex flex-col items-center gap-2 rounded-3xl bg-black/60 px-8 py-5 text-center">
                  {phase === "countdown" ? (
                    <span className="text-[96px] leading-none font-extrabold">{count}</span>
                  ) : phase === "recording" ? (
                    <>
                      <span className="flex items-center gap-2 text-xl font-extrabold">
                        <span className="size-4 animate-pulse rounded-full bg-[#ff4d4d]" />
                        Γράφω · {count}″
                      </span>
                      <span className="h-2 w-48 overflow-hidden rounded-full bg-white/25">
                        <span
                          className="block h-full bg-[#ff7a45] transition-[width] duration-1000 ease-linear"
                          style={{
                            width: `${(count / RECORD_SECONDS) * 100}%`,
                          }}
                        />
                      </span>
                    </>
                  ) : (
                    <span className="text-[64px] leading-none font-extrabold">Stop!</span>
                  )}
                </div>
              </div>
            ) : null}
          </SignCameraView>
        </div>
      ) : null}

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
          {phase === "recording" ? (
            <button type="button" className={button.primary(false)} onClick={stopRecording}>
              Stop τώρα
            </button>
          ) : (
            <button
              type="button"
              aria-busy={busy || undefined}
              className={button.primary(false)}
              onClick={startRecording}
            >
              {phase === "countdown" ? `Ξεκινά σε ${count}…` : `Πρόσθεσε στο λεξιλόγιο: «${target}»`}
            </button>
          )}
          <button
            type="button"
            aria-pressed={mode === "test"}
            className={button.secondary(false)}
            onClick={() => {
              if (!cameraOn) setCameraOn(true);
              if (busy) return;
              setMode(mode === "test" ? "teach" : "test");
              setMessage(
                mode === "test"
                  ? ""
                  : vocabulary.length === 0
                    ? "Δίδαξε πρώτα τουλάχιστον ένα νόημα."
                    : "Κάνε ένα νόημα και μετά κατέβασε τα χέρια ή κράτα τα ακίνητα: θα σου πω τι αναγνώρισα.",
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
              <li
                key={e.gloss}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-(--surface) p-3"
              >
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
