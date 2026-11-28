/**
 * Μικρά ελληνικά βοηθήματα για φυσικά labels («Στείλε μήνυμα στη Μαρία», «με τον Δημήτρη»).
 * Ένα label που λέει ακριβώς τι θα γίνει (WCAG 2.4.6) είναι πιο χρήσιμο από ένα σκέτο «Μήνυμα».
 */

import type { PublicProfile } from "@/lib/types";

type Gender = "f" | "m" | null;

function genderOf(profile: Pick<PublicProfile, "gender">): Gender {
  if (profile.gender === "Γυναίκα") return "f";
  if (profile.gender === "Άνδρας") return "m";
  return null;
}

/** Αιτιατική ονόματος: «Δημήτρης» → «Δημήτρη», «Νίκος» → «Νίκο». Τα θηλυκά μένουν ίδια. */
export function accusative(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  const name = profile.displayName.trim();
  return genderOf(profile) === "m" && /ς$/.test(name) ? name.slice(0, -1) : name;
}

// «την» πριν από φωνήεν και κ, π, τ, ξ, ψ, γκ, μπ, ντ, τσ, τζ.
const KEEP_N = /^([αεηιουωάέήίόύώ]|κ|π|τ|ξ|ψ|γκ|μπ|ντ|τσ|τζ)/i;

/** «στη Μαρία», «στην Ελένη», «στον Δημήτρη» ή «σε Alex» αν δεν ξέρουμε φύλο. */
export function toPerson(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  const name = accusative(profile);
  const g = genderOf(profile);
  if (g === "m") return `στον ${name}`;
  if (g === "f") return KEEP_N.test(name) ? `στην ${name}` : `στη ${name}`;
  return `σε ${name}`;
}

/** «με τη Μαρία», «με την Ελένη», «με τον Δημήτρη». */
export function withPerson(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  return withArticle("με", profile);
}

/** «από τη Μαρία», «από τον Δημήτρη». */
export function fromPerson(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  return withArticle("από", profile);
}

function withArticle(prefix: string, profile: Pick<PublicProfile, "displayName" | "gender">): string {
  const name = accusative(profile);
  const g = genderOf(profile);
  if (g === "m") return `${prefix} τον ${name}`;
  if (g === "f") return KEEP_N.test(name) ? `${prefix} την ${name}` : `${prefix} τη ${name}`;
  return `${prefix} ${name}`;
}

const TIME = new Intl.DateTimeFormat("el-GR", { hour: "2-digit", minute: "2-digit" });
const DAY = new Intl.DateTimeFormat("el-GR", { weekday: "long", day: "numeric", month: "long" });

export function formatTime(iso: string): string {
  return TIME.format(new Date(iso));
}

export function formatDay(iso: string): string {
  return DAY.format(new Date(iso));
}

/** Αιτιατική με άρθρο, χωρίς πρόθεση: «τη Μαρία», «τον Δημήτρη». */
export function thePerson(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  return withPerson(profile).replace(/^με /, "");
}

/** «εκείνη» / «εκείνον» / «τον άλλον» (όταν δεν ξέρουμε φύλο). */
export function themPronoun(profile: Pick<PublicProfile, "gender">): string {
  const g = genderOf(profile);
  return g === "f" ? "εκείνη" : g === "m" ? "εκείνον" : "τον άλλον";
}

/** Ονομαστική με άρθρο: «ο Δημήτρης», «η Μαρία» (χωρίς φύλο: σκέτο το όνομα). */
export function personNominative(profile: Pick<PublicProfile, "displayName" | "gender">): string {
  const g = genderOf(profile);
  const name = profile.displayName.trim();
  return g === "m" ? `ο ${name}` : g === "f" ? `η ${name}` : name;
}
