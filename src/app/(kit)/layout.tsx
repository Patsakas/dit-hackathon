import { KitShell } from "@/components/app-shell";

// Οθόνες ΑΚΡΙΒΩΣ όπως το UI kit της «Γέφυρας» (src/gefyra): Γνωριμίες, Μηνύματα, Κοινότητα, Χώροι, προφίλ ατόμου.
export default function KitLayout({ children }: { children: React.ReactNode }) {
  return <KitShell>{children}</KitShell>;
}
