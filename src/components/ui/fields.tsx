"use client";

/**
 * Πεδία φόρμας: ΠΑΝΤΑ ορατό label, υπόδειξη και λάθος συνδεδεμένα με aria-describedby.
 * ChoiceGroup: «μία ερώτηση ανά οθόνη» με μεγάλες κάρτες-επιλογές (radio).
 * Switch: διακόπτης με role="switch" και ορατή κατάσταση σε κείμενο (όχι μόνο χρώμα).
 */

import { forwardRef, useId } from "react";
import type { ComponentProps } from "react";
import { CheckIcon } from "./icons";
import { ErrorNote } from "./notice";

const INPUT =
  "w-full rounded-2xl bg-surface px-4 py-3 text-base text-ink placeholder:text-ink-2 " +
  "[border-width:var(--border-w)] border-solid border-line target";

type TextAreaProps = Omit<ComponentProps<"textarea">, "id"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Κρυφό label (μόνο για screen reader) όταν το πλαίσιο το εξηγεί ήδη οπτικά. */
  hideLabel?: boolean;
};

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(function TextArea(
  { label, hint, error, hideLabel, className = "", ...rest },
  ref,
) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "font-semibold"}>
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-2">
          {hint}
        </p>
      ) : null}
      <textarea
        ref={ref}
        id={id}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        className={`${INPUT} min-h-28 resize-y ${className}`}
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
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="text-sm text-ink-2">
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

/**
 * Ομάδα επιλογών (radio) σε μεγάλες κάρτες. Το `legend` είναι η ερώτηση της οθόνης.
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
      className="flex flex-col gap-4"
      aria-describedby={[descId, error ? errorId : undefined].filter(Boolean).join(" ") || undefined}
    >
      <legend className="mb-2">{legend}</legend>
      {description ? (
        <p id={descId} className="text-lg text-ink-2">
          {description}
        </p>
      ) : null}
      <ul className="flex flex-col gap-3">
        {choices.map((choice) => {
          const checked = value === choice.value;
          return (
            <li key={choice.value}>
              <label
                className={`target flex cursor-pointer items-center gap-4 rounded-2xl p-4 [border-width:var(--border-w)] border-solid ${
                  checked ? "border-primary-border bg-primary text-on-primary" : "border-line bg-surface text-ink hover:bg-surface-2"
                } ring-within`}
              >
                <input
                  type="radio"
                  name={name}
                  value={choice.value}
                  checked={checked}
                  onChange={() => onChange(choice.value)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-full [border-width:var(--border-w)] border-solid ${
                    checked ? "border-on-primary bg-on-primary text-primary" : "border-line bg-surface"
                  }`}
                >
                  {checked ? <CheckIcon className="size-5" /> : null}
                </span>
                <span className="flex flex-col">
                  <span className="text-lg font-bold">{choice.label}</span>
                  {choice.description ? (
                    <span className={checked ? "text-on-primary" : "text-ink-2"}>{choice.description}</span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {error ? <ErrorNote id={errorId} title={error} /> : null}
    </fieldset>
  );
}

/** Διακόπτης on/off. Η κατάσταση φαίνεται και ως κείμενο («Ναι» / «Όχι»). */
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
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface p-4 [border-width:var(--border-w)] border-solid border-line">
      <div className="flex min-w-0 flex-1 basis-48 flex-col">
        <span id={`${id}-label`} className="font-semibold">
          {label}
        </span>
        {description ? (
          <span id={`${id}-desc`} className="text-sm text-ink-2">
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
        className={`target inline-flex shrink-0 items-center gap-2 rounded-full px-3 font-semibold [border-width:var(--border-w)] border-solid ${
          checked ? "border-primary-border bg-primary text-on-primary" : "border-line bg-surface-2 text-ink"
        }`}
      >
        <span
          aria-hidden="true"
          className={`relative h-6 w-11 rounded-full [border-width:var(--border-w)] border-solid ${
            checked ? "border-on-primary bg-on-primary" : "border-line bg-surface"
          }`}
        >
          <span
            className={`absolute top-0.5 size-4 rounded-full transition-[left] ${
              checked ? "left-[1.35rem] bg-primary" : "left-0.5 bg-line"
            }`}
          />
        </span>
        <span aria-hidden="true">{checked ? "Ναι" : "Όχι"}</span>
      </button>
    </div>
  );
}
