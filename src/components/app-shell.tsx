"use client";

/**
 * Ο «σκελετός» κάθε οθόνης, κατά τα HIG της Apple:
 *  - Μπάρα πλοήγησης (πάνω) με υλικό/θόλωμα, και «Βοήθεια» ΠΑΝΤΑ στην ίδια θέση (WCAG 3.2.6).
 *  - Μπάρα καρτελών (κάτω, κινητό) / πλαϊνή μπάρα (υπολογιστής, όπως στο iPad).
 *    Η τρέχουσα καρτέλα έχει και «κάψουλα» πίσω της, όχι μόνο χρώμα (WCAG 1.4.1).
 *  - Οπτική ειδοποίηση σαν banner του iPhone.
 *  - Skip link και <main>.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAccessibility, useVisualAlert } from "@/features/accessibility/provider";
import { AnnouncerProvider } from "./ui/announcer";
import { Button } from "./ui/button";
import { AppIcon, ChatIcon, HeartIcon, HelpIcon, PlaceIcon, UserIcon, UsersIcon } from "./ui/icons";

/** Οι καρτέλες του σχεδίου «Γέφυρα» (Γνωριμίες · Μηνύματα · Κοινότητα · Προφίλ), συν τους Χώρους. */
const NAV = [
  { href: "/discover", label: "Γνωριμίες", Icon: HeartIcon },
  { href: "/chat", label: "Μηνύματα", Icon: ChatIcon },
  { href: "/places", label: "Χώροι", Icon: PlaceIcon },
  { href: "/community", label: "Κοινότητα", Icon: UsersIcon },
  { href: "/profile", label: "Προφίλ", Icon: UserIcon },
] as const;

/**
 * Σκελετός για τις οθόνες του UI kit της «Γέφυρας» (src/app/(kit)): χωρίς την κεφαλίδα και την πλαϊνή μπάρα,
 * γιατί κάθε οθόνη του kit έχει δικό της <main> (Screen) και δική της κάτω μπάρα (TabBar).
 */
export function KitShell({ children }: { children: React.ReactNode }) {
  return (
      <AnnouncerProvider>
        <a
          href="#main"
          className="sr-only z-50 rounded-xl bg-primary px-5 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Μετάβαση στο περιεχόμενο
        </a>
        <VisualAlertBanner />
        <div className="gf-page">{children}</div>
      </AnnouncerProvider>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAccessibility();
  return (
    <AnnouncerProvider>
      <a
        href="#main"
        className="sr-only z-50 rounded-xl bg-primary px-5 py-3 font-semibold text-on-primary focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Μετάβαση στο περιεχόμενο
      </a>

      <header className="material sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-[length:var(--border-w)] border-separator px-4 py-1.5 sm:px-6">
        <Link
          href={user ? "/discover" : "/"}
          className="target flex items-center gap-2 rounded-lg text-headline font-semibold text-ink no-underline"
        >
          <AppIcon className="size-8" />
          <span>UNIFY</span>
          <span className="sr-only">, αρχική</span>
        </Link>
        <Link
          href="/help"
          className="target flex items-center gap-1.5 rounded-lg px-2 text-body text-accent no-underline hover:bg-tint"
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
        <main
          id="main"
          tabIndex={-1}
          className={`flex flex-1 flex-col outline-none ${user ? "pb-[calc(88px+env(safe-area-inset-bottom))] md:pb-0" : ""}`}
        >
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
      className="material fixed inset-x-0 bottom-0 z-30 border-t-[length:var(--border-w)] border-separator pb-[env(safe-area-inset-bottom)] md:static md:w-64 md:border-r-[length:var(--border-w)] md:border-t-0"
    >
      {/*
        Στο κινητό η μπάρα καρτελών ΔΕΝ μεγαλώνει με τη ρύθμιση γραμμάτων της εφαρμογής (σε px, όχι rem),
        όπως η μπάρα καρτελών του iOS με το Dynamic Type: αλλιώς στα 2x οι ετικέτες σπάνε σε συλλαβές
        και η μπάρα πιάνει το ¼ της οθόνης. Το zoom του browser τη μεγαλώνει κανονικά (WCAG 1.4.4),
        και στον υπολογιστή η πλαϊνή μπάρα μεγαλώνει μαζί με όλα.
      */}
      <ul className="grid grid-cols-5 gap-[2px] px-[4px] py-[6px] md:flex md:flex-col md:gap-1 md:p-3">
        {NAV.map(({ href, label, Icon }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`target flex flex-col items-center justify-center gap-[2px] rounded-[16px] px-[2px] py-[6px] text-[13px]/[16px] font-bold no-underline md:flex-row md:justify-start md:gap-3 md:rounded-xl md:px-3 md:py-2 md:text-body ${
                  current
                    ? "bg-tint font-semibold text-accent md:bg-primary md:text-on-primary"
                    : "text-ink-2 hover:bg-surface-2 md:text-ink"
                }`}
              >
                <Icon className="size-[28px] md:size-6" />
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

/**
 * Οπτική ειδοποίηση (για όσους έχουν visualAlerts), σαν banner του iPhone.
 * Δεν είναι live region: την ανακοίνωση την κάνει το announcer.
 */
function VisualAlertBanner() {
  const { current, dismiss } = useVisualAlert();
  if (!current) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-2 z-40 flex justify-center px-3">
      <div className="material pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl p-3 shadow-xl ring-1 ring-separator">
        <AppIcon className="size-10" />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-footnote font-semibold text-ink-2">UNIFY</span>
          <p key={current.id} className="text-subheadline font-semibold">
            {current.text}
          </p>
        </div>
        <Button variant="secondary" onClick={dismiss} className="px-3 text-subheadline">
          Κλείσιμο
          <span className="sr-only"> ειδοποίησης</span>
        </Button>
      </div>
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
      <p role="status" className="p-6 text-body text-ink-2">
        {status === "loading" ? "Φόρτωση…" : "Πρέπει να συνδεθείς. Μεταφορά στην αρχική…"}
      </p>
    );
  }
  return <>{children}</>;
}
