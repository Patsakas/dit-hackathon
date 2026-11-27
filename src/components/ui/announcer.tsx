"use client";

/**
 * Ανακοινώσεις για screen readers (WCAG 4.1.3): «Στάλθηκε», νέο μήνυμα, λάθη.
 * Δύο μόνιμες περιοχές aria-live (πρέπει να υπάρχουν ΠΡΙΝ αλλάξει το περιεχόμενο).
 * Δεν μετακινούν ποτέ το focus.
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

type Announce = (text: string, options?: { assertive?: boolean }) => void;

const AnnouncerContext = createContext<Announce | null>(null);

export function AnnouncerProvider({ children }: { children: React.ReactNode }) {
  const [polite, setPolite] = useState("");
  const [assertive, setAssertive] = useState("");
  const timers = useRef<{ polite?: ReturnType<typeof setTimeout>; assertive?: ReturnType<typeof setTimeout> }>({});

  const announce = useCallback<Announce>((text, options) => {
    const key = options?.assertive ? "assertive" : "polite";
    const set = key === "assertive" ? setAssertive : setPolite;
    // Καθαρισμός και μετά το νέο κείμενο, ώστε να ανακοινώνεται και όταν είναι ίδιο με το προηγούμενο.
    set("");
    clearTimeout(timers.current[key]);
    timers.current[key] = setTimeout(() => set(text), 60);
  }, []);

  const value = useMemo(() => announce, [announce]);

  return (
    <AnnouncerContext.Provider value={value}>
      {children}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {polite}
      </div>
      <div aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertive}
      </div>
    </AnnouncerContext.Provider>
  );
}

export function useAnnounce(): Announce {
  const ctx = useContext(AnnouncerContext);
  if (!ctx) throw new Error("useAnnounce: λείπει το <AnnouncerProvider>");
  return ctx;
}
