/**
 * Button και ButtonLink του design system, στο στυλ της «Γέφυρας»:
 *  - cta       = πορτοκαλί με σκούρο κείμενο: η ΠΙΟ σημαντική ενέργεια της οθόνης (μία ανά οθόνη)
 *  - primary   = μωβ, λευκό κείμενο: κύρια ενέργεια
 *  - accent    = «tinted» (μωβ κείμενο σε απαλό μωβ)
 *  - secondary = «outline» (μωβ περίγραμμα σε λευκό)
 *  - quiet     = μόνο κείμενο
 *  - danger    = καταστροφική ενέργεια (κόκκινο)
 *
 * Κανόνες που εφαρμόζονται ΕΔΩ, μία φορά για όλη την εφαρμογή:
 *  - Στόχος αφής ≥ 44px (HIG), ≥ 64px με largeTargets, μέσω της κλάσης `target`.
 *  - Ορατό focus (globals.css).
 *  - ΔΕΝ υπάρχει prop `disabled`: ένα κουμπί που δεν μπορεί να εκτελεστεί μένει ενεργό
 *    και, αν πατηθεί, εξηγεί τι λείπει (docs/accessibility-rules.md §4).
 *    Για «σε εξέλιξη» υπάρχει το `busy` (aria-busy + κείμενο).
 */

import Link from "next/link";
import type { ComponentProps } from "react";

export type ButtonVariant = "cta" | "primary" | "accent" | "secondary" | "quiet" | "danger";

const BASE =
  "target inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-headline font-bold " +
  "[border-width:var(--border-w)] border-solid no-underline text-center transition-[filter,background-color] " +
  "active:brightness-90";

const VARIANTS: Record<ButtonVariant, string> = {
  cta: "bg-cta text-on-cta border-cta shadow-[var(--shadow-cta)] hover:brightness-105",
  primary: "bg-primary text-on-primary border-primary-border hover:brightness-110",
  accent: "bg-tint text-accent border-transparent hover:brightness-95",
  secondary: "bg-surface text-accent border-line hover:bg-tint",
  quiet: "bg-transparent text-accent border-transparent hover:bg-tint",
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
