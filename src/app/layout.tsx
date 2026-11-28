import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { AccessibilityProvider } from "@/features/accessibility/provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

// Γραμματοσειρά: η γραμματοσειρά του συστήματος (SF Pro σε iPhone/Mac). Η Inter (με ελληνικά)
// είναι το fallback για Windows/Android, γιατί η SF δεν επιτρέπεται ως webfont.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "greek"] });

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
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col">
        <AccessibilityProvider>
          <AppShell>{children}</AppShell>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
