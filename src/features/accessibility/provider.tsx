"use client";

/**
 * AccessibilityProvider: ο τρέχων χρήστης, το ΙΔΙΩΤΙΚΟ του accessibility profile,
 * και η εφαρμογή των προτιμήσεών του σε όλη την εφαρμογή (στο <html>).
 * Ιδιοκτησία: branch `frontend`.
 *
 *  - textScale    → --text-scale (όλα τα μεγέθη σε rem)
 *  - highContrast → data-contrast="high"
 *  - reduceMotion → data-motion="reduce" (μαζί με το prefers-reduced-motion του συστήματος)
 *  - largeTargets → data-targets="large" (στόχοι 64px)
 *
 * `previewPrefs` εφαρμόζει προσωρινά ρυθμίσεις (ζωντανή προεπισκόπηση στο onboarding/ρυθμίσεις).
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { data } from "@/features/data";
import type { AccessibilityPreferences, AccessibilityProfile, PublicProfile } from "@/lib/types";
import { defaultPreferencesFor } from "./defaults";

export const NO_NEEDS: AccessibilityProfile["needs"] = {
  vision: "none",
  hearing: "none",
  speech: "none",
  mobility: "none",
  dexterity: "none",
  cognitive: "none",
};

const NEUTRAL_PREFS = defaultPreferencesFor(NO_NEEDS);

type Status = "loading" | "signed-out" | "ready";

interface Session {
  user: PublicProfile | null;
  profile: AccessibilityProfile | null;
}

async function fetchSession(): Promise<Session> {
  const user = await data.getCurrentUser();
  return { user, profile: user ? await data.getMyAccessibilityProfile() : null };
}

interface AccessibilityContextValue {
  status: Status;
  user: PublicProfile | null;
  /** Το αποθηκευμένο profile (null αν δεν έχει γίνει ακόμα onboarding). */
  profile: AccessibilityProfile | null;
  /** Οι ρυθμίσεις που ισχύουν ΤΩΡΑ (προεπισκόπηση > αποθηκευμένες > ουδέτερες). */
  prefs: AccessibilityPreferences;
  signIn(userId: string): Promise<void>;
  signOut(): Promise<void>;
  saveProfile(profile: AccessibilityProfile): Promise<void>;
  updateUser(patch: Partial<Omit<PublicProfile, "id" | "verified">>): Promise<void>;
  previewPrefs(prefs: AccessibilityPreferences | null): void;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<PublicProfile | null>(null);
  const [profile, setProfile] = useState<AccessibilityProfile | null>(null);
  const [preview, setPreview] = useState<AccessibilityPreferences | null>(null);

  const apply = useCallback((session: Session) => {
    setUser(session.user);
    setProfile(session.profile);
    setStatus(session.user ? "ready" : "signed-out");
  }, []);

  useEffect(() => {
    // Φόρτωση της συνεδρίας από το DataService (mock: sessionStorage), μία φορά στην αρχή.
    let alive = true;
    fetchSession().then((session) => alive && apply(session));
    return () => {
      alive = false;
    };
  }, [apply]);

  const prefs = preview ?? profile?.prefs ?? NEUTRAL_PREFS;

  // Εφαρμογή των προτιμήσεων στο <html>.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--text-scale", String(prefs.textScale));
    toggleAttr(root, "data-contrast", prefs.highContrast ? "high" : null);
    toggleAttr(root, "data-motion", prefs.reduceMotion ? "reduce" : null);
    toggleAttr(root, "data-targets", prefs.largeTargets ? "large" : null);
  }, [prefs.textScale, prefs.highContrast, prefs.reduceMotion, prefs.largeTargets]);

  const signIn = useCallback(
    async (userId: string) => {
      await data.signInAsDemo(userId);
      apply(await fetchSession());
    },
    [apply],
  );

  const signOut = useCallback(async () => {
    await data.signOut();
    setPreview(null);
    apply(await fetchSession());
  }, [apply]);

  const saveProfile = useCallback(async (next: AccessibilityProfile) => {
    await data.saveMyAccessibilityProfile(next);
    setProfile(next);
    setPreview(null);
  }, []);

  const updateUser = useCallback(async (patch: Partial<Omit<PublicProfile, "id" | "verified">>) => {
    setUser(await data.updateMyProfile(patch));
  }, []);

  const value = useMemo<AccessibilityContextValue>(
    () => ({ status, user, profile, prefs, signIn, signOut, saveProfile, updateUser, previewPrefs: setPreview }),
    [status, user, profile, prefs, signIn, signOut, saveProfile, updateUser],
  );

  return (
    <AccessibilityContext.Provider value={value}>
      <VisualAlertProvider>{children}</VisualAlertProvider>
    </AccessibilityContext.Provider>
  );
}

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error("useAccessibility: λείπει το <AccessibilityProvider>");
  return ctx;
}

function toggleAttr(el: HTMLElement, name: string, value: string | null) {
  if (value === null) el.removeAttribute(name);
  else el.setAttribute(name, value);
}

// ─────────────────────────────────────────────────────────────
// Οπτικές ειδοποιήσεις (για όσους έχουν `visualAlerts`): banner αντί για ήχο.
// ─────────────────────────────────────────────────────────────

interface VisualAlert {
  id: number;
  text: string;
}

interface VisualAlertContextValue {
  current: VisualAlert | null;
  show(text: string): void;
  dismiss(): void;
}

const VisualAlertContext = createContext<VisualAlertContextValue | null>(null);

function VisualAlertProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<VisualAlert | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setCurrent(null);
  }, []);

  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    counter.current += 1;
    setCurrent({ id: counter.current, text });
    // Η πληροφορία υπάρχει και στη λίστα· το banner φεύγει μόνο του, ή με «Κλείσιμο».
    timer.current = setTimeout(() => setCurrent(null), 8000);
  }, []);

  const value = useMemo(() => ({ current, show, dismiss }), [current, show, dismiss]);
  return <VisualAlertContext.Provider value={value}>{children}</VisualAlertContext.Provider>;
}

export function useVisualAlert(): VisualAlertContextValue {
  const ctx = useContext(VisualAlertContext);
  if (!ctx) throw new Error("useVisualAlert: λείπει το <AccessibilityProvider>");
  return ctx;
}
