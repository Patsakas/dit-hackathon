"use client";

/**
 * «Η φωνή μου»: ο χρήστης διαλέγει τη φωνή με την οποία ακούγονται τα ΓΡΑΠΤΑ του μηνύματα
 * σε όσους τα ακούνε (contract §3.4). Ιδιοκτησία: branch `ai-bridge`.
 * ⏱️ Ώρα 0: εδώ ακούτε και συγκρίνετε τις ελληνικές φωνές (browser ή cloud).
 */

import { useEffect, useRef, useState } from "react";
import { bridge } from "@/features/bridge";
import { data } from "@/features/data";
import type { PublicProfile, VoiceOption } from "@/lib/types";
import { DemoSignIn, useSession } from "../live/_components/session";
import { button, focusRing } from "../live/_components/ui";

export default function VoicePage() {
  const session = useSession();

  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-bold">Η φωνή μου</h1>
      {session.status === "loading" && <output aria-live="polite" className="block">Φόρτωση…</output>}
      {session.status === "signed-out" && <DemoSignIn onSignedIn={session.reload} />}
      {session.status === "ready" && <VoicePicker me={session.me} large={session.profile.prefs.largeTargets} />}
    </main>
  );
}

function VoicePicker({ me, large }: { me: PublicProfile; large: boolean }) {
  const [voices, setVoices] = useState<VoiceOption[] | null>(null);
  const [selected, setSelected] = useState(me.voiceId ?? "");
  const [saved, setSaved] = useState(me.voiceId);
  const [status, setStatus] = useState("");
  const [error, setError] = useState<string | null>(null);
  const firstRadioRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    bridge.listVoices().then(setVoices, () => setVoices([]));
    return () => bridge.stopSpeaking();
  }, []);

  const sample = `Γεια σου, με λένε ${me.displayName}. Χαίρομαι που γνωριζόμαστε.`;
  const labelOf = (id: string) => voices?.find((v) => v.id === id)?.label ?? id;
  const usesCloud = voices?.some((v) => v.provider === "cloud");

  function preview(voiceId: string) {
    bridge.stopSpeaking(); // όχι επικάλυψη: η νέα προεπισκόπηση αντικαθιστά την προηγούμενη
    void bridge.speak(sample, { voiceId });
  }

  async function save() {
    setStatus("");
    if (!selected) {
      setError("Διάλεξε πρώτα μια φωνή από τη λίστα.");
      firstRadioRef.current?.focus();
      return;
    }
    setError(null);
    try {
      await data.updateMyProfile({ voiceId: selected });
      setSaved(selected);
      setStatus(`Αποθηκεύτηκε: ${labelOf(selected)}. Έτσι θα ακούγονται τα γραπτά σου μηνύματα σε όσους τα ακούνε.`);
    } catch {
      setError("Η φωνή δεν αποθηκεύτηκε. Πάτα ξανά «Κράτα αυτή τη φωνή».");
    }
  }

  return (
    <>
      <p className="max-w-prose text-lg">
        Όταν γράφεις, όσοι προτιμούν να ακούνε τα μηνύματα θα τα ακούνε με τη φωνή που θα διαλέξεις εδώ. Πάτα «Άκου» για
        να τη δοκιμάσεις.
      </p>
      {voices && !usesCloud && (
        <p className="max-w-prose text-base">
          Τώρα ακούγεται η φωνή του browser σου. Όταν ρυθμιστεί η cloud υπηρεσία φωνής, οι φωνές θα ακούγονται πιο φυσικά.
        </p>
      )}

      {voices === null ? (
        <output aria-live="polite" className="block">Φόρτωση φωνών…</output>
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 text-2xl font-bold">Διάλεξε φωνή</legend>
          <ul className="flex flex-col gap-3">
            {voices.map((voice, index) => (
              <li
                key={voice.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-neutral-300 p-3 dark:border-neutral-600"
              >
                <input
                  ref={index === 0 ? firstRadioRef : undefined}
                  id={`voice-${voice.id}`}
                  type="radio"
                  name="voice"
                  value={voice.id}
                  checked={selected === voice.id}
                  onChange={() => {
                    setSelected(voice.id);
                    setError(null);
                  }}
                  className={`size-7 accent-blue-700 dark:accent-sky-300 ${focusRing}`}
                />
                <label htmlFor={`voice-${voice.id}`} className="flex-1 text-xl">
                  {voice.label}
                  {saved === voice.id && <span className="text-base"> · η τωρινή σου φωνή</span>}
                </label>
                <button
                  type="button"
                  className={button.secondary(large)}
                  aria-label={`Άκου: ${voice.label}`}
                  onClick={() => preview(voice.id)}
                >
                  <span aria-hidden="true">▶</span> Άκου
                </button>
              </li>
            ))}
          </ul>
        </fieldset>
      )}

      {error && (
        <p role="alert" className="text-lg font-semibold text-red-700 dark:text-red-300">
          <span aria-hidden="true">⚠️ </span>
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="button" className={`${button.primary(large)} text-xl`} onClick={save}>
          Κράτα αυτή τη φωνή
        </button>
        <button type="button" className={button.secondary(large)} onClick={() => bridge.stopSpeaking()}>
          <span aria-hidden="true">⏹</span> Σταμάτα την εκφώνηση
        </button>
      </div>
      <output aria-live="polite" className="block text-lg">
        {status}
      </output>
    </>
  );
}
