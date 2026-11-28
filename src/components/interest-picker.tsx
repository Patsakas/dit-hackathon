"use client";

/**
 * Επιλογή ενδιαφερόντων: κουμπιά-διακόπτες (aria-pressed) ανά ομάδα, και «Πρόσθεσε δικό σου».
 *  - Η επιλογή φαίνεται με ✓ ΚΑΙ χρώμα, ποτέ μόνο με χρώμα (WCAG 1.4.1).
 *  - Στο όριο, κανένα κουμπί δεν απενεργοποιείται: αν πατηθεί, λέμε τι λείπει και πώς συνεχίζεις.
 *  - Ένα πάτημα, χωρίς σύρσιμο ή κράτημα.
 */

import { useId, useRef, useState } from "react";
import { canonicalInterest, INTEREST_GROUPS, interestKey, isCatalogInterest, MAX_INTERESTS } from "./interests";
import { Button } from "./ui/button";
import { CheckIcon } from "./ui/icons";
import { ErrorNote } from "./ui/notice";

function Chip({ label, pressed, onToggle }: { label: string; pressed: boolean; onToggle(): void }) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onToggle}
        className={`target inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-subheadline font-semibold [border-width:var(--border-w)] border-solid ${
          pressed ? "border-primary-border bg-primary text-on-primary" : "border-line bg-surface text-ink hover:bg-surface-2"
        }`}
      >
        {pressed ? <CheckIcon className="size-4" /> : null}
        {label}
      </button>
    </li>
  );
}

export function InterestPicker({ value, onChange }: { value: string[]; onChange(next: string[]): void }) {
  const id = useId();
  const [custom, setCustom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const customRef = useRef<HTMLInputElement>(null);
  const selected = new Set(value.map(interestKey));
  const own = value.filter((v) => !isCatalogInterest(v));

  function toggle(interest: string) {
    const key = interestKey(interest);
    if (selected.has(key)) {
      setError(null);
      onChange(value.filter((v) => interestKey(v) !== key));
      return;
    }
    if (value.length >= MAX_INTERESTS) {
      setError(`Έχεις ήδη ${MAX_INTERESTS} ενδιαφέροντα. Βγάλε ένα για να προσθέσεις «${interest}».`);
      return;
    }
    setError(null);
    onChange([...value, interest]);
  }

  function addCustom() {
    const interest = canonicalInterest(custom);
    if (!interest) {
      setError("Γράψε πρώτα το ενδιαφέρον σου στο πεδίο «Κάτι άλλο;».");
      customRef.current?.focus();
      return;
    }
    if (interest.length > 40) {
      setError("Το ενδιαφέρον είναι πολύ μεγάλο. Γράψ' το σε λιγότερους από 40 χαρακτήρες.");
      customRef.current?.focus();
      return;
    }
    if (selected.has(interestKey(interest))) {
      setError(`Το «${interest}» είναι ήδη στα ενδιαφέροντά σου.`);
      return;
    }
    toggle(interest);
    if (value.length < MAX_INTERESTS) setCustom("");
  }

  return (
    <section aria-labelledby={`${id}-title`} aria-describedby={`${id}-hint`} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1 px-1">
        <h3 id={`${id}-title`} className="text-subheadline font-semibold">
          Ενδιαφέροντα
        </h3>
        <p id={`${id}-hint`} className="text-footnote text-ink-2">
          Διάλεξε έως {MAX_INTERESTS}. Τα βλέπουν όσοι σε βρίσκουν στα Άτομα, και σας δείχνουμε τι έχετε κοινό.
        </p>
        {/* Ανακοινώνεται μετά από κάθε πάτημα, χωρίς να μετακινείται το focus. */}
        <output className="text-footnote font-semibold">
          {value.length === 0 ? "Δεν έχεις διαλέξει ακόμα." : `Επέλεξες ${value.length} από ${MAX_INTERESTS}.`}
        </output>
      </div>

      {INTEREST_GROUPS.map((group) => (
        <fieldset key={group.title} className="flex flex-col gap-2">
          <legend className="mb-2 px-1 text-footnote font-semibold text-ink-2">{group.title}</legend>
          <ul className="flex flex-wrap gap-2">
            {group.items.map((item) => (
              <Chip key={item} label={item} pressed={selected.has(interestKey(item))} onToggle={() => toggle(item)} />
            ))}
          </ul>
        </fieldset>
      ))}

      {own.length > 0 ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 px-1 text-footnote font-semibold text-ink-2">Δικά σου</legend>
          <ul className="flex flex-wrap gap-2">
            {own.map((item) => (
              <Chip key={item} label={item} pressed onToggle={() => toggle(item)} />
            ))}
          </ul>
        </fieldset>
      ) : null}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-custom`} className="px-1 text-subheadline font-semibold">
          Κάτι άλλο;
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            ref={customRef}
            id={`${id}-custom`}
            value={custom}
            maxLength={60}
            onChange={(e) => {
              setCustom(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder="π.χ. Αστρονομία"
            className="target min-w-0 flex-1 rounded-xl bg-surface px-4 py-3 text-body text-ink placeholder:text-ink-2 [border-width:var(--border-w)] border-solid border-line"
          />
          <Button onClick={addCustom}>
            Πρόσθεσε<span className="sr-only"> ενδιαφέρον</span>
          </Button>
        </div>
      </div>

      {error ? <ErrorNote title={error} /> : null}
    </section>
  );
}
