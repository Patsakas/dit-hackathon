import { AppShell } from "@/components/app-shell";

// Οθόνες με τον «παλιό» σκελετό (κεφαλίδα + πλαϊνή/κάτω μπάρα): αρχική, onboarding, προφίλ, ρυθμίσεις, live…
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
