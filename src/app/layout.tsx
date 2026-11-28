import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { AccessibilityProvider } from "@/features/accessibility/provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

// Γραμματοσειρά της «Γέφυρας»: Manrope, με ελληνικά. Φορτώνεται από το next/font (self-hosted στο build),
// οπότε δουλεύει και χωρίς internet στη σκηνή.
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "greek"] });

export const metadata: Metadata = {
  title: {
    template: "%s · UNIFY",
    default: "UNIFY · Διαφορετικοί τρόποι. Μία συζήτηση.",
  },
  description:
    "Κοινωνική πλατφόρμα για άτομα με αναπηρία, με AI γέφυρα επικοινωνίας που προσαρμόζεται στον παραλήπτη.",
};

// Ζουμ πάντα επιτρεπτό (WCAG 1.4.4). viewport-fit=cover για τις «εγκοπές» του iPhone.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f0ff" },
    { media: "(prefers-color-scheme: dark)", color: "#120a24" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${manrope.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <AccessibilityProvider>
          <AppShell>{children}</AppShell>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
