/**
 * Κύκλος με το αρχικό του ονόματος (σχέδιο «Γέφυρα»: μωβ για τον άλλον, πορτοκαλί για εμένα).
 * Διακοσμητικό: το όνομα υπάρχει πάντα και ως κείμενο δίπλα.
 */
const TONES = {
  neutral: "bg-surface-2 text-ink-2",
  primary: "bg-primary text-on-primary",
  cta: "bg-cta text-on-cta",
} as const;

export function Avatar({
  name,
  tone = "neutral",
  className = "size-10 text-headline",
}: {
  name: string;
  tone?: keyof typeof TONES;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-extrabold ${TONES[tone]} ${className}`}
    >
      {name.trim().charAt(0).toLocaleUpperCase("el")}
    </span>
  );
}
