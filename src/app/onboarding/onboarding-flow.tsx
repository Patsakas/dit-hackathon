"use client";

/**
 * Onboarding: «μία ερώτηση ανά οθόνη».
 *  1. Πώς στέλνεις  2. Πώς λαμβάνεις γραπτά  3. Πώς λαμβάνεις φωνητικά
 *  4. (Προαιρετικό) κάτι για την όραση, την ακοή… → μόνο για να ΠΡΟΤΕΙΝΟΥΜΕ ρυθμίσεις
 *  5. Έλεγχος με ζωντανή προεπισκόπηση → αποθήκευση
 *
 * Κανόνες: ποτέ διάγνωση ή ποσοστό· το «Συνέχεια» δεν απενεργοποιείται, εξηγεί τι λείπει·
 * το focus πάει στον τίτλο κάθε νέου βήματος· ό,τι έχει ήδη απαντηθεί έρχεται προσυμπληρωμένο.
 */

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  PreferencesForm,
  RECEIVE_TEXT_CHOICES,
  RECEIVE_VOICE_CHOICES,
  SEND_CHOICES,
} from "@/components/preferences-form";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/fields";
import { CheckIcon } from "@/components/ui/icons";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { NO_NEEDS, useAccessibility } from "@/features/accessibility/provider";
import { defaultPreferencesFor } from "@/features/accessibility/defaults";
import { communicationSummaryFor } from "@/features/accessibility/summary";
import type { AccessibilityNeeds, AccessibilityPreferences, ReceiveFormat } from "@/lib/types";

const TOTAL = 5;

/** Επιλογές του βήματος 4: πώς λειτουργείς, όχι διάγνωση. */
const NEED_OPTIONS: { id: string; label: string; apply(n: AccessibilityNeeds): AccessibilityNeeds }[] = [
  { id: "blind", label: "Δεν βλέπω την οθόνη (χρησιμοποιώ screen reader)", apply: (n) => ({ ...n, vision: "blind" }) },
  { id: "low_vision", label: "Βλέπω λίγο, χρειάζομαι μεγάλα γράμματα", apply: (n) => ({ ...n, vision: n.vision === "blind" ? "blind" : "low_vision" }) },
  { id: "deaf", label: "Δεν ακούω", apply: (n) => ({ ...n, hearing: "deaf" }) },
  { id: "hard_of_hearing", label: "Ακούω λίγο", apply: (n) => ({ ...n, hearing: n.hearing === "deaf" ? "deaf" : "hard_of_hearing" }) },
  { id: "non_speaking", label: "Δεν χρησιμοποιώ προφορικό λόγο", apply: (n) => ({ ...n, speech: "non_speaking" }) },
  { id: "speech_limited", label: "Μιλάω με δυσκολία", apply: (n) => ({ ...n, speech: n.speech === "non_speaking" ? "non_speaking" : "limited" }) },
  { id: "dexterity", label: "Δυσκολεύομαι να χρησιμοποιήσω τα χέρια μου", apply: (n) => ({ ...n, dexterity: "limited" }) },
  { id: "wheelchair", label: "Χρησιμοποιώ αμαξίδιο (για τους χώρους)", apply: (n) => ({ ...n, mobility: "wheelchair" }) },
  { id: "easy_read", label: "Προτιμώ απλά, σύντομα κείμενα", apply: (n) => ({ ...n, cognitive: "easy_read" }) },
];

function selectedNeedIds(needs: AccessibilityNeeds): string[] {
  const ids: string[] = [];
  if (needs.vision === "blind") ids.push("blind");
  if (needs.vision === "low_vision") ids.push("low_vision");
  if (needs.hearing === "deaf") ids.push("deaf");
  if (needs.hearing === "hard_of_hearing") ids.push("hard_of_hearing");
  if (needs.speech === "non_speaking") ids.push("non_speaking");
  if (needs.speech === "limited") ids.push("speech_limited");
  if (needs.dexterity === "limited") ids.push("dexterity");
  if (needs.mobility === "wheelchair") ids.push("wheelchair");
  if (needs.cognitive === "easy_read") ids.push("easy_read");
  return ids;
}

function needsFrom(ids: string[]): AccessibilityNeeds {
  return NEED_OPTIONS.filter((o) => ids.includes(o.id)).reduce((n, o) => o.apply(n), NO_NEEDS);
}

export function OnboardingFlow() {
  const { user, profile, saveProfile, updateUser, previewPrefs } = useAccessibility();
  const router = useRouter();
  const announce = useAnnounce();

  const [step, setStep] = useState(1);
  const [sendMode, setSendMode] = useState<AccessibilityPreferences["sendMode"] | null>(profile?.prefs.sendMode ?? null);
  const [receiveText, setReceiveText] = useState<ReceiveFormat | null>(profile?.prefs.receiveText ?? null);
  const [receiveVoice, setReceiveVoice] = useState<ReceiveFormat | null>(profile?.prefs.receiveVoice ?? null);
  const [needIds, setNeedIds] = useState<string[]>(profile ? selectedNeedIds(profile.needs) : []);
  const [prefs, setPrefs] = useState<AccessibilityPreferences | null>(profile?.prefs ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const stepRef = useRef<HTMLDivElement>(null);

  // Ζωντανή προεπισκόπηση στο βήμα 5. Φεύγοντας χωρίς αποθήκευση, επιστρέφουν οι αποθηκευμένες.
  useEffect(() => {
    previewPrefs(step === TOTAL ? prefs : null);
  }, [step, prefs, previewPrefs]);
  useEffect(() => () => previewPrefs(null), [previewPrefs]);

  function fail(message: string) {
    setError(message);
    // Το λάθος ανακοινώνεται (role=alert) και το focus πάει στην πρώτη επιλογή.
    requestAnimationFrame(() => stepRef.current?.querySelector<HTMLInputElement>("input")?.focus());
  }

  function goTo(next: number) {
    setError(null);
    setStep(next);
  }

  function next() {
    if (step === 1 && !sendMode) return fail("Διάλεξε μία απάντηση για να συνεχίσεις.");
    if (step === 2 && !receiveText) return fail("Διάλεξε μία απάντηση για να συνεχίσεις.");
    if (step === 3 && !receiveVoice) return fail("Διάλεξε μία απάντηση για να συνεχίσεις.");
    if (step === 4) {
      // Οι ανάγκες ΠΡΟΤΕΙΝΟΥΝ ρυθμίσεις· οι απαντήσεις των βημάτων 1–3 μένουν όπως τις έδωσε ο χρήστης.
      const suggested = defaultPreferencesFor(needsFrom(needIds));
      setPrefs({
        ...suggested,
        sendMode: sendMode!,
        receiveText: receiveText!,
        receiveVoice: receiveVoice!,
      });
    }
    goTo(step + 1);
  }

  async function save() {
    if (!user || !prefs) return;
    setSaving(true);
    try {
      await saveProfile({ userId: user.id, needs: needsFrom(needIds), prefs });
      await updateUser({ communicationSummary: communicationSummaryFor(prefs) });
      announce("Οι ρυθμίσεις σου αποθηκεύτηκαν.");
      router.push("/discover");
    } catch {
      setSaving(false);
      setError("Η αποθήκευση δεν έγινε. Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αποθήκευση».");
    }
  }

  const errorId = "onboarding-error";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <p className="font-semibold text-ink-2">
          Βήμα {step} από {TOTAL}
        </p>
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full bg-accent" style={{ width: `${(step / TOTAL) * 100}%` }} />
        </div>
      </div>

      <div key={step} ref={stepRef} className="flex flex-col gap-6">
        {step === 1 ? (
          <ChoiceGroup
            legend={<PageTitle>Πώς στέλνεις μηνύματα;</PageTitle>}
            name="sendMode"
            choices={SEND_CHOICES}
            value={sendMode}
            onChange={(v) => (setSendMode(v), setError(null))}
            error={error ?? undefined}
            errorId={errorId}
          />
        ) : null}

        {step === 2 ? (
          <ChoiceGroup
            legend={<PageTitle>Πώς θες να λαμβάνεις όσα σου γράφουν;</PageTitle>}
            name="receiveText"
            choices={RECEIVE_TEXT_CHOICES}
            value={receiveText}
            onChange={(v) => (setReceiveText(v), setError(null))}
            error={error ?? undefined}
            errorId={errorId}
          />
        ) : null}

        {step === 3 ? (
          <ChoiceGroup
            legend={<PageTitle>Πώς θες να λαμβάνεις όσα σου λένε φωνητικά;</PageTitle>}
            name="receiveVoice"
            choices={RECEIVE_VOICE_CHOICES}
            value={receiveVoice}
            onChange={(v) => (setReceiveVoice(v), setError(null))}
            error={error ?? undefined}
            errorId={errorId}
          />
        ) : null}

        {step === 4 ? (
          <fieldset className="flex flex-col gap-4" aria-describedby="needs-why">
            <legend className="mb-2">
              <PageTitle>Θες να μας πεις κάτι ακόμα; (προαιρετικό)</PageTitle>
            </legend>
            <InfoNote id="needs-why" title="Το βλέπεις μόνο εσύ.">
              Το χρησιμοποιούμε μόνο για να σου προτείνουμε ρυθμίσεις στο επόμενο βήμα. Δεν φαίνεται ποτέ σε
              άλλους. Μπορείς να μη διαλέξεις τίποτα.
            </InfoNote>
            <ul className="flex flex-col gap-3">
              {NEED_OPTIONS.map((option) => {
                const checked = needIds.includes(option.id);
                return (
                  <li key={option.id}>
                    <label
                      className={`target ring-within flex cursor-pointer items-center gap-4 rounded-2xl p-4 [border-width:var(--border-w)] border-solid ${
                        checked ? "border-primary-border bg-primary text-on-primary" : "border-line bg-surface hover:bg-surface-2"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() =>
                          setNeedIds((ids) => (checked ? ids.filter((i) => i !== option.id) : [...ids, option.id]))
                        }
                      />
                      <span
                        aria-hidden="true"
                        className={`grid size-8 shrink-0 place-items-center rounded-lg [border-width:var(--border-w)] border-solid ${
                          checked ? "border-on-primary bg-on-primary text-primary" : "border-line bg-surface"
                        }`}
                      >
                        {checked ? <CheckIcon className="size-5" /> : null}
                      </span>
                      <span className="text-lg font-semibold">{option.label}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ) : null}

        {step === 5 && prefs ? (
          <section aria-labelledby="review-title" className="flex flex-col gap-6">
            <PageTitle id="review-title">Έλεγξε τις ρυθμίσεις σου</PageTitle>
            <p className="text-lg text-ink-2">
              Οι αλλαγές φαίνονται αμέσως σε όλη την εφαρμογή. Μπορείς να τις αλλάξεις όποτε θέλεις από τις
              Ρυθμίσεις.
            </p>
            <InfoNote title="Έτσι θα βλέπουν οι άλλοι πώς επικοινωνείς:">
              <p className="text-lg font-semibold text-ink">«{communicationSummaryFor(prefs)}»</p>
              <p>Μόνο ο τρόπος επικοινωνίας, ποτέ η αναπηρία σου.</p>
            </InfoNote>
            <PreferencesForm value={prefs} onChange={setPrefs} />
            {error ? <ErrorNote title={error} /> : null}
          </section>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {step > 1 ? (
          <Button onClick={() => goTo(step - 1)}>Πίσω</Button>
        ) : (
          <span />
        )}
        {step < TOTAL ? (
          <Button variant="primary" onClick={next} className="text-lg sm:min-w-40">
            {step === 4 && needIds.length === 0 ? "Παράλειψη" : "Συνέχεια"}
          </Button>
        ) : (
          <Button variant="primary" onClick={save} busy={saving} className="text-lg sm:min-w-40">
            {saving ? "Αποθήκευση…" : "Αποθήκευση"}
          </Button>
        )}
      </div>
    </div>
  );
}
