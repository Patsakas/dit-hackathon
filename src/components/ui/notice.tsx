/**
 * Μηνύματα λάθους και πληροφορίας.
 * Λάθος = εικονίδιο + τι πήγε στραβά + πώς διορθώνεται (+ κουμπί δράσης). Ποτέ μόνο χρώμα.
 */

import { AlertIcon, InfoIcon } from "./icons";

type NoticeProps = {
  id?: string;
  /** Τι πήγε στραβά (ή τι πρέπει να ξέρει ο χρήστης). */
  title: string;
  /** Πώς διορθώνεται / τι κάνει τώρα. */
  children?: React.ReactNode;
  /** Κουμπί δράσης (π.χ. «Δοκίμασε ξανά»). */
  action?: React.ReactNode;
  /** true = ανακοινώνεται αμέσως (role="alert"). Για λάθη που εμφανίζονται μετά από ενέργεια. */
  live?: boolean;
  className?: string;
};

export function ErrorNote({ id, title, children, action, live = true, className = "" }: NoticeProps) {
  return (
    <div
      id={id}
      role={live ? "alert" : undefined}
      className={`flex gap-3 rounded-2xl bg-danger-bg p-4 text-ink [border-width:var(--border-w)] border-danger ${className}`}
    >
      <AlertIcon className="mt-0.5 size-6 text-danger" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-bold">{title}</p>
        {children ? <div className="text-ink">{children}</div> : null}
        {action ? <div>{action}</div> : null}
      </div>
    </div>
  );
}

export function InfoNote({ id, title, children, action, live = false, className = "" }: NoticeProps) {
  return (
    <div
      id={id}
      role={live ? "status" : undefined}
      className={`flex gap-3 rounded-2xl bg-surface p-4 [border-width:var(--border-w)] border-line ${className}`}
    >
      <InfoIcon className="mt-0.5 size-6 text-accent" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-bold">{title}</p>
        {children ? <div className="text-ink-2">{children}</div> : null}
        {action ? <div>{action}</div> : null}
      </div>
    </div>
  );
}
