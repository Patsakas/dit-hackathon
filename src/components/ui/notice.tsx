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
  /** true = ανακοινώνεται αμέσως (role="alert" / "status"). */
  live?: boolean;
  className?: string;
};

export function ErrorNote({ id, title, children, action, live = true, className = "" }: NoticeProps) {
  return (
    <div
      id={id}
      role={live ? "alert" : undefined}
      className={`flex gap-3 rounded-xl bg-danger-bg p-4 text-ink [border-width:var(--border-w)] border-solid border-danger ${className}`}
    >
      <AlertIcon className="mt-0.5 size-6 text-danger" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-headline font-semibold">{title}</p>
        {children ? <div className="text-subheadline">{children}</div> : null}
        {action ? <div className="mt-1">{action}</div> : null}
      </div>
    </div>
  );
}

export function InfoNote({ id, title, children, action, live = false, className = "" }: NoticeProps) {
  return (
    <div id={id} role={live ? "status" : undefined} className={`card flex gap-3 p-4 ${className}`}>
      <InfoIcon className="mt-0.5 size-6 text-accent" />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-headline font-semibold">{title}</p>
        {children ? <div className="text-subheadline text-ink-2">{children}</div> : null}
        {action ? <div className="mt-1">{action}</div> : null}
      </div>
    </div>
  );
}
