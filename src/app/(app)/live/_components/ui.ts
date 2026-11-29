/**
 * Κοινές κλάσεις Tailwind για τις οθόνες του ai-bridge (live, voice).
 *
 * Μόνο τα design tokens του frontend (`--surface`, `--ink`, `--primary`, `--focus`…, βλ. tokens.css),
 * ώστε οι σελίδες να ακολουθούν το θέμα, το σκούρο και την υψηλή αντίθεση της εφαρμογής.
 * Ορατό focus παντού, στόχοι αφής ≥ 44px (≥ 64px με `largeTargets`).
 */

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-(--focus) focus-visible:ring-offset-2 focus-visible:ring-offset-(--bg)";

export const target = (large: boolean) => (large ? "min-h-16 min-w-16 px-6" : "min-h-11 min-w-11 px-4");

const base = `inline-flex items-center justify-center gap-2 rounded-xl border-2 font-semibold ${focusRing}`;

export const button = {
  primary: (large: boolean) =>
    `${base} ${target(large)} border-(--primary) bg-(--primary) text-(--on-primary) hover:opacity-90`,
  secondary: (large: boolean) =>
    `${base} ${target(large)} border-(--ink) bg-(--surface) text-(--ink) hover:bg-(--surface-2)`,
  danger: (large: boolean) =>
    `${base} ${target(large)} border-(--danger) bg-(--danger) text-(--on-primary) hover:opacity-90`,
};

/** Πλαίσιο περιεχομένου (κάρτα, λίστα, υπότιτλοι). */
export const panel = "rounded-xl border-2 border-(--line) bg-(--surface)";

/** Λάθος: εικονίδιο + κείμενο (ποτέ μόνο χρώμα). */
export const errorBox = "rounded-xl border-2 border-(--danger) bg-(--danger-bg) p-4";
export const errorText = "font-semibold text-(--danger)";

/** Δευτερεύον κείμενο (ώρα, ετικέτες). */
export const mutedText = "text-(--ink-2)";
