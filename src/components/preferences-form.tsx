"use client";

/**
 * Οι ρυθμίσεις εμφάνισης και βοήθειας, σαν τις Ρυθμίσεις του iPhone (ομάδες με διακόπτες).
 * Τις χρησιμοποιούν το onboarding (βήμα 5) και οι Ρυθμίσεις.
 * Κάθε αλλαγή εφαρμόζεται ΑΜΕΣΩΣ ως προεπισκόπηση (AccessibilityProvider.previewPrefs).
 */

import type { AccessibilityPreferences, ReceiveFormat } from "@/lib/types";
import { SectionTitle } from "./ui/page-title";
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
};

export function PreferencesForm({ value, onChange }: Props) {
  const set = <K extends keyof AccessibilityPreferences>(key: K, v: AccessibilityPreferences[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="flex flex-col gap-8">
      <ChoiceGroup
        legend={<SectionTitle as="h2">Μέγεθος γραμμάτων</SectionTitle>}
        name="textScale"
        choices={SCALE_CHOICES}
        value={String(value.textScale) as "1" | "1.25" | "1.5" | "2"}
        onChange={(v) => set("textScale", Number(v) as AccessibilityPreferences["textScale"])}
      />

      <section className="flex flex-col gap-2" aria-labelledby="prefs-view">
        <SectionTitle id="prefs-view">Εμφάνιση και χειρισμός</SectionTitle>
        <div className="list-group">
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
        </div>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="prefs-help">
        <SectionTitle id="prefs-help">Βοήθεια στα μηνύματα</SectionTitle>
        <div className="list-group">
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
        </div>
      </section>
    </div>
  );
}
