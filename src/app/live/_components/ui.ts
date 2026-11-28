/**
 * Κοινές κλάσεις Tailwind για τις οθόνες του ai-bridge (live, voice).
 * Ορατό focus παντού, στόχοι αφής ≥ 44px (≥ 64px με `largeTargets`), αντίθεση WCAG AA σε light/dark.
 */

export const focusRing =
  "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-600 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-sky-300";

export const target = (large: boolean) => (large ? "min-h-16 min-w-16 px-6" : "min-h-11 min-w-11 px-4");

const base = `inline-flex items-center justify-center gap-2 rounded-xl font-semibold ${focusRing}`;

export const button = {
  primary: (large: boolean) =>
    `${base} ${target(large)} bg-blue-700 text-white hover:bg-blue-800 dark:bg-sky-300 dark:text-black dark:hover:bg-sky-200`,
  secondary: (large: boolean) =>
    `${base} ${target(large)} border-2 border-current bg-background hover:bg-neutral-100 dark:hover:bg-neutral-800`,
  danger: (large: boolean) =>
    `${base} ${target(large)} bg-red-700 text-white hover:bg-red-800 dark:bg-red-300 dark:text-black dark:hover:bg-red-200`,
};

/** Κείμενο μόνο για screen readers (π.χ. η περιοχή ανακοινώσεων). */
export const srOnly = "sr-only";
