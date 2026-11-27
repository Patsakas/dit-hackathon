"use client";

/**
 * Οι ρυθμίσεις εμφάνισης και βοήθειας. Το χρησιμοποιούν το onboarding (βήμα 5) και οι Ρυθμίσεις.
 * Κάθε αλλαγή εφαρμόζεται ΑΜΕΣΩΣ ως προεπισκόπηση (AccessibilityProvider.previewPrefs).
 */

import type { AccessibilityPreferences, ReceiveFormat } from "@/lib/types";
import { ChoiceGroup, Switch, type Choice } from "./ui/fields";

export const SEND_CHOICES: Choice<AccessibilityPreferences["sendMode"]>[] = [
  { value: "text", label: "Γράφοντας", description: "Πληκτρολόγιο, οθόνη braille ή έτοιμες προτάσεις" },
  { value: "voice", label: "Μιλώντας", description: "Η φωνή σου γίνεται κείμενο. Το ελέγχεις πριν σταλεί." },
];

export const RECEIVE_TEXT_CHOICES: Choice<ReceiveFormat>[] = [
  { value: "text", label: "Ως κείμενο", description: "Τα διαβάζεις στην οθόνη" },
  { value: "audio", label: "Ως ήχο", description: "Σου τα διαβάζουμε φωναχτά, με τη φωνή που διάλεξε ο καθένας" },
  { value: "both", label: "Και τα δύο", description: "Κείμενο, και κουμπί «Άκου» σε κάθε μήνυμα" },
];

export const RECEIVE_VOICE_CHOICES: Choice<ReceiveFormat>[] = [
  { value: "text", label: "Ως κείμενο", description: "Βλέπεις τη μεταγραφή της φωνής τους" },
  { value: "audio", label: "Ως ήχο", description: "Ακούς την ίδια τη φωνή τους" },
  { value: "both", label: "Και τα δύο", description: "Μεταγραφή, και κουμπί «Άκου»" },
];

const SCALE_CHOICES: Choice<"1" | "1.25" | "1.5" | "2">[] = [
  { value: "1", label: "Κανονικά" },
  { value: "1.25", label: "Μεγαλύτερα" },
  { value: "1.5", label: "Πολύ μεγάλα" },
  { value: "2", label: "Διπλάσια" },
];

type Props = {
  value: AccessibilityPreferences;
  onChange(next: AccessibilityPreferences): void;
  /** Ετικέτα επιπέδου για τους τίτλους των ενοτήτων (h2 στις Ρυθμίσεις, h2 και στο onboarding). */
  headingLevel?: 2 | 3;
};

export function PreferencesForm({ value, onChange, headingLevel = 2 }: Props) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const set = <K extends keyof AccessibilityPreferences>(key: K, v: AccessibilityPreferences[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="flex flex-col gap-8">
      <ChoiceGroup
        legend={<H className="font-display text-2xl font-black">Μέγεθος γραμμάτων</H>}
        name="textScale"
        choices={SCALE_CHOICES}
        value={String(value.textScale) as "1" | "1.25" | "1.5" | "2"}
        onChange={(v) => set("textScale", Number(v) as AccessibilityPreferences["textScale"])}
      />

      <section className="flex flex-col gap-3" aria-labelledby="prefs-view">
        <H id="prefs-view" className="font-display text-2xl font-black">
          Εμφάνιση και χειρισμός
        </H>
        <Switch
          label="Υψηλή αντίθεση"
          description="Μαύρο σε λευκό, πιο έντονα περιγράμματα"
          checked={value.highContrast}
          onChange={(v) => set("highContrast", v)}
        />
        <Switch
          label="Μεγάλα κουμπιά"
          description="Πιο εύκολο πάτημα, με περισσότερο χώρο ανάμεσα"
          checked={value.largeTargets}
          onChange={(v) => set("largeTargets", v)}
        />
        <Switch
          label="Λιγότερη κίνηση"
          description="Χωρίς κινούμενα εφέ"
          checked={value.reduceMotion}
          onChange={(v) => set("reduceMotion", v)}
        />
      </section>

      <section className="flex flex-col gap-3" aria-labelledby="prefs-help">
        <H id="prefs-help" className="font-display text-2xl font-black">
          Βοήθεια στα μηνύματα
        </H>
        <Switch
          label="Αυτόματη εκφώνηση"
          description="Τα νέα μηνύματα διαβάζονται φωναχτά μόλις φτάσουν. Κλείσ' το αν θες να ελέγχεις εσύ πότε ακούς (π.χ. με screen reader)."
          checked={value.autoPlayAudio}
          onChange={(v) => set("autoPlayAudio", v)}
        />
        <Switch
          label="Εύκολη Ανάγνωση"
          description="Απλοποίηση των μηνυμάτων, με το πρωτότυπο πάντα διαθέσιμο"
          checked={value.easyRead}
          onChange={(v) => set("easyRead", v)}
        />
        <Switch
          label="Προτάσεις απαντήσεων από AI"
          description="3 έτοιμες απαντήσεις. Τίποτα δεν στέλνεται αν δεν το επιβεβαιώσεις."
          checked={value.smartReplies}
          onChange={(v) => set("smartReplies", v)}
        />
        <Switch
          label="Οπτικές ειδοποιήσεις"
          description="Ένδειξη στην οθόνη όταν φτάνει μήνυμα, αντί για ήχο"
          checked={value.visualAlerts}
          onChange={(v) => set("visualAlerts", v)}
        />
      </section>
    </div>
  );
}
