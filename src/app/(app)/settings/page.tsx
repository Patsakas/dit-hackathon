import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "Ρυθμίσεις" };

export default function SettingsPage() {
  return (
    <RequireSession>
      <SettingsView />
    </RequireSession>
  );
}
