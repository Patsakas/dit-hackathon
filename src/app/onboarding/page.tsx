import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { OnboardingFlow } from "./onboarding-flow";

export const metadata: Metadata = { title: "Πώς επικοινωνείς" };

export default function OnboardingPage() {
  return (
    <RequireSession>
      <OnboardingFlow />
    </RequireSession>
  );
}
