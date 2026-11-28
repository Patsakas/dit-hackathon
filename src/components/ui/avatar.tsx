/**
 * Κύκλος με το αρχικό του ονόματος (όπως οι Επαφές του iPhone). Διακοσμητικό:
 * το όνομα υπάρχει πάντα και ως κείμενο δίπλα.
 */
export function Avatar({ name, className = "size-10 text-headline" }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-surface-2 font-semibold text-ink-2 ${className}`}
    >
      {name.trim().charAt(0).toLocaleUpperCase("el")}
    </span>
  );
}
