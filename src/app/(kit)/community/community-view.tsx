"use client";

/**
 * Κοινότητα, ΑΚΡΙΒΩΣ όπως το UI kit (src/gefyra/screens/CommunityScreen), με τα δεδομένα του demo
 * (src/features/community/demo.ts: φανταστικά, χωρίς πίνακα στη βάση). Το «Θα έρθω» μένει στη συσκευή.
 */

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { useAccessibility } from "@/features/accessibility/provider";
import { EVENTS, GROUPS, type EventFeature } from "@/features/community/demo";
import { CommunityScreen } from "@/gefyra/screens/CommunityScreen";
import type { AccessFeature, Circle, CommunityEvent } from "@/gefyra/types";
import { TAB_HREF } from "@/gefyra/routes";

const FEATURE: Record<EventFeature, AccessFeature> = {
  stepFree: "ramp",
  sign: "signLanguage",
  captions: "captions",
  quiet: "quiet",
  toilet: "toilet",
  guideDog: "guideDog",
};

const circles: Circle[] = GROUPS.map((label) => ({ id: label, label }));
const events: CommunityEvent[] = EVENTS.map((e) => ({
  id: e.id,
  circleId: e.group,
  title: e.title,
  when: e.when,
  where: e.where,
  features: e.features.map((f) => FEATURE[f]),
  imageAlt: e.picture,
  unknown: e.unknown,
}));

const noop = () => () => {};

export function CommunityView() {
  const router = useRouter();
  const { user } = useAccessibility();
  const key = `unify-community-going-v1:${user?.id ?? "anon"}`;
  // localStorage μόνο στον browser (όχι hydration mismatch).
  const stored = useSyncExternalStore(noop, () => localStorage.getItem(key) ?? "[]", () => null);
  if (stored === null) return null;
  const initial = (() => {
    try {
      return JSON.parse(stored) as string[];
    } catch {
      return [];
    }
  })();

  return (
    <CommunityScreen
      circles={circles}
      events={events}
      initialGoing={initial}
      onRsvp={(event, going) => {
        // Από το storage κάθε φορά (όχι την αρχική λίστα), για να μη χάνονται τα προηγούμενα πατήματα.
        let current: string[] = [];
        try {
          current = JSON.parse(localStorage.getItem(key) ?? "[]") as string[];
        } catch {
          current = [];
        }
        const set = new Set(current);
        if (going) set.add(event.id);
        else set.delete(event.id);
        try {
          localStorage.setItem(key, JSON.stringify([...set]));
        } catch {
          /* χωρίς storage: μένει μέχρι να κλείσει η σελίδα */
        }
      }}
      onNavigate={(tab) => router.push(TAB_HREF[tab])}
    />
  );
}
