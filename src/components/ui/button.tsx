/**
 * Button και ButtonLink του design system.
 *
 * Κανόνες που εφαρμόζονται ΕΔΩ, μία φορά για όλη την εφαρμογή:
 *  - Στόχος αφής ≥ 44px (≥ 64px με largeTargets) μέσω της κλάσης `target`.
 *  - Ορατό focus (globals.css), περίγραμμα με αντίθεση ≥ 3:1.
 *  - ΔΕΝ υπάρχει prop `disabled`: ένα κουμπί που δεν μπορεί να εκτελεστεί μένει ενεργό
 *    και, αν πατηθεί, εξηγεί τι λείπει (docs/accessibility-rules.md §4).
 *    Για «σε εξέλιξη» υπάρχει το `busy` (aria-busy + κείμενο).
 */

import Link from "next/link";
import type { ComponentProps } from "react";

export type ButtonVariant = "primary" | "accent" | "secondary" | "quiet" | "danger";

const BASE =
  "target inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-2 text-base font-semibold leading-tight " +
  "[border-width:var(--border-w)] border-solid transition-colors no-underline text-center";

const VARIANTS: Record<ButtonVariant, string> = {
  // Κίτρινο μόνο ως φόντο, με μαύρο κείμενο και περίγραμμα.
  primary: "bg-primary text-on-primary border-primary-border hover:brightness-95",
  accent: "bg-accent text-on-accent border-accent hover:brightness-110",
  secondary: "bg-surface text-ink border-ink-2 hover:bg-surface-2",
  quiet: "bg-transparent text-accent border-transparent underline underline-offset-4 hover:bg-surface-2",
  danger: "bg-danger text-bg border-danger hover:brightness-110",
};

export function buttonClasses(variant: ButtonVariant = "secondary", extra = "") {
  return `${BASE} ${VARIANTS[variant]} ${extra}`;
}

type ButtonProps = Omit<ComponentProps<"button">, "disabled"> & {
  variant?: ButtonVariant;
  /** Η ενέργεια τρέχει: ανακοινώνεται με aria-busy και το κείμενο πρέπει να το λέει («Αποστολή…»). */
  busy?: boolean;
};

export function Button({ variant = "secondary", busy, className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} aria-busy={busy || undefined} className={buttonClasses(variant, className)} {...rest} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant };

export function ButtonLink({ variant = "secondary", className = "", ...rest }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, className)} {...rest} />;
}
