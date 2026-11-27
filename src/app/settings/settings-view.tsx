"use client";

/**
 * Ρυθμίσεις: όλες οι προτιμήσεις, με άμεση προεπισκόπηση. Ό,τι απαντήθηκε στο onboarding
 * είναι ήδη επιλεγμένο (WCAG 3.3.7). Φεύγοντας χωρίς «Αποθήκευση» επιστρέφουν οι αποθηκευμένες.
 */

import { useEffect, useState } from "react";
import {
  PreferencesForm,
  RECEIVE_TEXT_CHOICES,
  RECEIVE_VOICE_CHOICES,
  SEND_CHOICES,
} from "@/components/preferences-form";
import { useAnnounce } from "@/components/ui/announcer";
import { Button } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/fields";
import { ErrorNote, InfoNote } from "@/components/ui/notice";
import { PageTitle } from "@/components/ui/page-title";
import { NO_NEEDS, useAccessibility } from "@/features/accessibility/provider";
import { communicationSummaryFor } from "@/features/accessibility/summary";
import type { AccessibilityPreferences } from "@/lib/types";

export function SettingsView() {
  const { user, profile, prefs: current, saveProfile, updateUser, previewPrefs } = useAccessibility();
  const announce = useAnnounce();
  const [draft, setDraft] = useState<AccessibilityPreferences>(current);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  useEffect(() => {
    previewPrefs(draft);
  }, [draft, previewPrefs]);
  useEffect(() => () => previewPrefs(null), [previewPrefs]);

  function change(next: AccessibilityPreferences) {
    setDraft(next);
    if (status !== "idle") setStatus("idle");
  }

  async function save() {
    if (!user) return;
    setStatus("saving");
    try {
      await saveProfile({ userId: user.id, needs: profile?.needs ?? NO_NEEDS, prefs: draft });
      await updateUser({ communicationSummary: communicationSummaryFor(draft) });
      setStatus("saved");
      announce("Οι ρυθμίσεις αποθηκεύτηκαν.");
    } catch {
      setStatus("error");
    }
  }

  const heading = (text: string) => <h2 className="font-display text-2xl font-black">{text}</h2>;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-8 sm:px-8">
      <div className="flex flex-col gap-2">
        <PageTitle>Ρυθμίσεις</PageTitle>
        <p className="text-lg text-ink-2">Οι αλλαγές φαίνονται αμέσως. Πάτα «Αποθήκευση» για να μείνουν.</p>
      </div>

      <ChoiceGroup
        legend={heading("Πώς στέλνεις μηνύματα")}
        name="sendMode"
        choices={SEND_CHOICES}
        value={draft.sendMode}
        onChange={(v) => change({ ...draft, sendMode: v })}
      />
      <ChoiceGroup
        legend={heading("Πώς λαμβάνεις όσα σου γράφουν")}
        name="receiveText"
        choices={RECEIVE_TEXT_CHOICES}
        value={draft.receiveText}
        onChange={(v) => change({ ...draft, receiveText: v })}
      />
      <ChoiceGroup
        legend={heading("Πώς λαμβάνεις όσα σου λένε φωνητικά")}
        name="receiveVoice"
        choices={RECEIVE_VOICE_CHOICES}
        value={draft.receiveVoice}
        onChange={(v) => change({ ...draft, receiveVoice: v })}
      />

      <PreferencesForm value={draft} onChange={change} />

      <InfoNote title="Έτσι θα βλέπουν οι άλλοι πώς επικοινωνείς:">
        <p className="text-lg font-semibold text-ink">«{communicationSummaryFor(draft)}»</p>
      </InfoNote>

      {status === "error" ? (
        <ErrorNote title="Η αποθήκευση δεν έγινε.">Έλεγξε τη σύνδεσή σου και πάτα ξανά «Αποθήκευση».</ErrorNote>
      ) : null}
      {status === "saved" ? <InfoNote title="Αποθηκεύτηκαν." /> : null}

      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={save} busy={status === "saving"} className="text-lg sm:min-w-40">
          {status === "saving" ? "Αποθήκευση…" : "Αποθήκευση"}
        </Button>
        <Button
          onClick={() => {
            setDraft(profile?.prefs ?? current);
            setStatus("idle");
            announce("Επαναφέρθηκαν οι αποθηκευμένες ρυθμίσεις.");
          }}
        >
          Επαναφορά
        </Button>
      </div>
    </div>
  );
}
