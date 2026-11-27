"use client";

/**
 * Το «σκελετό» κάθε οθόνης: skip link, κεφαλίδα με «Βοήθεια» ΠΑΝΤΑ στην ίδια θέση (WCAG 3.2.6),
 * οπτικές ειδοποιήσεις, μόνιμη πλοήγηση (κάτω στο κινητό, πλάι στον υπολογιστή) και <main>.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAccessibility, useVisualAlert } from "@/features/accessibility/provider";
import { AnnouncerProvider } from "./ui/announcer";
import { Button } from "./ui/button";
import { ChatIcon, CloseIcon, HelpIcon, PeopleIcon, PlaceIcon, UnifyMark, UserIcon } from "./ui/icons";

const NAV = [
  { href: "/discover", label: "Άτομα", Icon: PeopleIcon },
  { href: "/chat", label: "Μηνύματα", Icon: ChatIcon },
  { href: "/places", label: "Χώροι", Icon: PlaceIcon },
  { href: "/profile", label: "Προφίλ", Icon: UserIcon },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAccessibility();
  return (
    <AnnouncerProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-2xl bg-yellow px-5 py-3 font-bold text-on-yellow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Μετάβαση στο περιεχόμενο
      </a>

      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-[length:var(--border-w)] border-line bg-surface px-4 py-2 sm:px-6">
        <Link
          href={user ? "/discover" : "/"}
          className="target flex items-center gap-2 rounded-xl font-display text-2xl font-black text-ink no-underline"
        >
          <UnifyMark className="h-8 w-9 text-ink" />
          <span>UNIFY</span>
          <span className="sr-only">, αρχική</span>
        </Link>
        <Link
          href="/help"
          className="target flex items-center gap-2 rounded-xl px-3 font-semibold text-ink no-underline hover:bg-surface-2"
        >
          <HelpIcon className="size-6" />
          Βοήθεια
        </Link>
      </header>

      <VisualAlertBanner />

      <div className="flex flex-1 flex-col md:flex-row">
        {user ? (
          <Suspense fallback={null}>
            <MainNav />
          </Suspense>
        ) : null}
        <main id="main" tabIndex={-1} className={`flex flex-1 flex-col outline-none ${user ? "pb-32 md:pb-0" : ""}`}>
          {children}
        </main>
      </div>
    </AnnouncerProvider>
  );
}

function MainNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Κύρια πλοήγηση"
      className="fixed inset-x-0 bottom-0 z-30 border-t-[length:var(--border-w)] border-line bg-surface md:static md:w-60 md:border-r-[length:var(--border-w)] md:border-t-0"
    >
      <ul className="grid grid-cols-4 md:flex md:flex-col md:gap-1 md:p-3">
        {NAV.map(({ href, label, Icon }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`target flex flex-col items-center justify-center gap-1 px-1 py-2 text-sm font-semibold no-underline md:flex-row md:justify-start md:gap-3 md:rounded-2xl md:px-4 md:text-base ${
                  current ? "bg-yellow text-on-yellow" : "text-ink hover:bg-surface-2"
                }`}
              >
                <Icon className="size-7 md:size-6" />
                {label}
                {current ? <span className="sr-only">(είσαι εδώ)</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Οπτική ειδοποίηση (για όσους έχουν visualAlerts). Δεν είναι live region: την ανακοίνωση την κάνει το announcer. */
function VisualAlertBanner() {
  const { current, dismiss } = useVisualAlert();
  if (!current) return null;
  return (
    <div className="tactile sticky top-0 z-40 flex items-center justify-between gap-3 border-b-[length:var(--border-w)] border-ink px-4 py-3 text-on-yellow">
      <p key={current.id} className="font-bold">
        {current.text}
      </p>
      <Button variant="secondary" onClick={dismiss} aria-label="Κλείσιμο ειδοποίησης">
        <CloseIcon className="size-5" />
        Κλείσιμο
      </Button>
    </div>
  );
}

/**
 * Για οθόνες που θέλουν συνδεδεμένο χρήστη. Όσο φορτώνει: «Φόρτωση…» (role=status).
 * Χωρίς σύνδεση: επιστροφή στην αρχική.
 */
export function RequireSession({ children }: { children: React.ReactNode }) {
  const { status } = useAccessibility();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed-out") router.replace("/");
  }, [status, router]);

  if (status !== "ready") {
    return (
      <p role="status" className="p-6 text-lg">
        {status === "loading" ? "Φόρτωση…" : "Πρέπει να συνδεθείς. Μεταφορά στην αρχική…"}
      </p>
    );
  }
  return <>{children}</>;
}
