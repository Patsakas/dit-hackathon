"use client";

/**
 * Πεδία φόρμας, στο ύφος του iOS, χωρίς να χάνουν τίποτα από την προσβασιμότητα:
 *  - TextField / TextArea: ΠΑΝΤΑ ορατό label, υπόδειξη και λάθος συνδεδεμένα με aria-describedby,
 *    περίγραμμα ≥ 3:1 (στο iOS τα πεδία συχνά δεν έχουν περίγραμμα· εδώ χρειάζεται, WCAG 1.4.11).
 *  - ChoiceGroup / CheckList: λίστα «inset grouped» με ✓ στην επιλογή (όπως οι Ρυθμίσεις του iPhone),
 *    πάνω σε native radio/checkbox.
 *  - Switch: ο διακόπτης του iOS, με role="switch" και ορατό «Ναι/Όχι» (όπως οι «Ετικέτες On/Off» του iOS).
 */

import { forwardRef, useId } from "react";
import type { ComponentProps } from "react";
import { CheckIcon } from "./icons";
import { ErrorNote } from "./notice";

const INPUT =
  "w-full rounded-xl bg-surface px-4 py-3 text-body text-ink placeholder:text-ink-2 " +
  "[border-width:var(--border-w)] border-solid border-line target";

type TextAreaProps = Omit<ComponentProps<"textarea">, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Κρυφό label (μόνο για screen reader) όταν το πλαίσιο το εξηγεί ήδη οπτικά. */
  hideLabel?: boolean;
  /** Κλάσεις για το εξωτερικό πλαίσιο (π.χ. `flex-1` σε σειρά με κουμπιά). */
  wrapperClassName?: string;
};

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, hideLabel, wrapperClassName = "", className = "", ...rest },
  ref,
) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={`flex flex-col gap-1.5 ${wrapperClassName}`}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "px-1 text-subheadline font-semibold"}>
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="px-1 text-footnote text-ink-2">
          {hint}
        </p>
      ) : null}
      <textarea
        ref={ref}
        id={id}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        className={`${INPUT} ${className.includes("min-h-") ? "" : "min-h-28"} resize-y ${className}`}
        {...rest}
      />
      {error ? <ErrorNote id={errorId} title={error} /> : null}
    </div>
  );
});

type TextFieldProps = Omit<ComponentProps<"input">, "id"> & { label: string; hint?: string; error?: string };

export function TextField({ label, hint, error, className = "", ...rest }: TextFieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="px-1 text-subheadline font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="px-1 text-footnote text-ink-2">
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        className={`${INPUT} ${className}`}
        {...rest}
      />
      {error ? <ErrorNote id={errorId} title={error} /> : null}
    </div>
  );
}

export interface Choice<T extends string> {
  value: T;
  label: string;
  description?: string;
}

/** Μία γραμμή λίστας με κρυφό radio/checkbox: ολόκληρη η γραμμή πατιέται, ✓ δεξιά όταν είναι επιλεγμένη. */
function ChoiceRow({
  type,
  name,
  value,
  checked,
  label,
  description,
  onChange,
}: {
  type: "radio" | "checkbox";
  name: string;
  value: string;
  checked: boolean;
  label: string;
  description?: string;
  onChange(): void;
}) {
  return (
    <li>
      <label className="target ring-within flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-surface-2/50">
        <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className={`text-body ${checked ? "font-semibold" : ""}`}>{label}</span>
          {description ? <span className="text-subheadline text-ink-2">{description}</span> : null}
        </span>
        <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center text-accent">
          {checked ? <CheckIcon className="size-6" /> : null}
        </span>
      </label>
    </li>
  );
}

/**
 * Ομάδα επιλογών (radio), ως λίστα iOS με ✓. Το `legend` είναι η ερώτηση της οθόνης.
 * Με βελάκια αλλάζει επιλογή (native radio), με Tab φεύγει από την ομάδα.
 */
export function ChoiceGroup<T extends string>({
  legend,
  description,
  name,
  choices,
  value,
  onChange,
  error,
  errorId,
}: {
  legend: React.ReactNode;
  description?: string;
  name: string;
  choices: Choice<T>[];
  value: T | null;
  onChange(value: T): void;
  error?: string;
  errorId?: string;
}) {
  const id = useId();
  const descId = description ? `${id}-desc` : undefined;
  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={[descId, error ? errorId : undefined].filter(Boolean).join(" ") || undefined}
    >
      <legend className="mb-3">{legend}</legend>
      {description ? (
        <p id={descId} className="px-1 text-body text-ink-2">
          {description}
        </p>
      ) : null}
      <ul className="list-group">
        {choices.map((choice) => (
          <ChoiceRow
            key={choice.value}
            type="radio"
            name={name}
            value={choice.value}
            checked={value === choice.value}
            label={choice.label}
            description={choice.description}
            onChange={() => onChange(choice.value)}
          />
        ))}
      </ul>
      {error ? <ErrorNote id={errorId} title={error} /> : null}
    </fieldset>
  );
}

/** Πολλαπλή επιλογή (checkbox), ως λίστα iOS με ✓. */
export function CheckList({
  name,
  options,
  selected,
  onToggle,
}: {
  name: string;
  options: { id: string; label: string }[];
  selected: string[];
  onToggle(id: string): void;
}) {
  return (
    <ul className="list-group">
      {options.map((option) => (
        <ChoiceRow
          key={option.id}
          type="checkbox"
          name={name}
          value={option.id}
          checked={selected.includes(option.id)}
          label={option.label}
          onChange={() => onToggle(option.id)}
        />
      ))}
    </ul>
  );
}

/**
 * Διακόπτης on/off, ως γραμμή των Ρυθμίσεων του iPhone. Βάλ' τον μέσα σε `<div className="list-group">`.
 * Η κατάσταση φαίνεται και ως κείμενο («Ναι» / «Όχι»), όχι μόνο με χρώμα.
 */
export function Switch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange(checked: boolean): void;
}) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-48 flex-col">
        <span id={`${id}-label`} className="text-body">
          {label}
        </span>
        {description ? (
          <span id={`${id}-desc`} className="text-footnote text-ink-2">
            {description}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-desc` : undefined}
        onClick={() => onChange(!checked)}
        className="target inline-flex shrink-0 items-center gap-2 rounded-full px-1"
      >
        <span aria-hidden="true" className="text-subheadline text-ink-2">
          {checked ? "Ναι" : "Όχι"}
        </span>
        <span
          aria-hidden="true"
          className={`relative h-[31px] w-[51px] rounded-full [border-width:var(--border-w)] border-solid transition-colors ${
            checked ? "border-success bg-success" : "border-line bg-surface-2"
          }`}
        >
          <span
            className={`absolute top-1/2 size-[25px] -translate-y-1/2 rounded-full bg-white shadow-md transition-[left] ${
              checked ? "left-[calc(100%-27px)]" : "left-[2px]"
            }`}
          />
        </span>
      </button>
    </div>
  );
}
