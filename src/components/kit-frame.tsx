"use client";

/**
 * Πλαίσιο του UI kit (Screen + TabBar) για σελίδες που δεν έχουν δικό τους σχέδιο στο kit
 * (λίστα Μηνυμάτων, προφίλ ατόμου, Χώροι): ίδιο φόντο, ίδιο <main>, ίδια κάτω μπάρα.
 */

import { useRouter } from "next/navigation";
import { Screen } from "@/gefyra/components/Screen";
import { TabBar } from "@/gefyra/components/TabBar";
import { TAB_HREF } from "@/gefyra/routes";
import type { Tab } from "@/gefyra/types";

export function KitFrame({ label, tab, children }: { label: string; tab?: Tab; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Screen label={label}>
      <div style={{ display: "flex", flex: 1, flexDirection: "column" }}>{children}</div>
      {tab ? <TabBar active={tab} onNavigate={(t) => router.push(TAB_HREF[t])} /> : null}
    </Screen>
  );
}
