import type { Metadata } from "next";
import { Commissioner, Inter } from "next/font/google";
import { AccessibilityProvider } from "@/features/accessibility/provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

// Και οι δύο υποστηρίζουν ελληνικούς χαρακτήρες. Commissioner: τίτλοι · Inter: κείμενο.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "greek"] });
const commissioner = Commissioner({ variable: "--font-commissioner", subsets: ["latin", "greek"] });

export const metadata: Metadata = {
  title: {
    template: "%s · UNIFY",
    default: "UNIFY · Διαφορετικοί τρόποι. Μία συζήτηση.",
  },
  description:
    "Κοινωνική πλατφόρμα για άτομα με αναπηρία, με AI γέφυρα επικοινωνίας που προσαρμόζεται στον παραλήπτη.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${inter.variable} ${commissioner.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <AccessibilityProvider>
          <AppShell>{children}</AppShell>
        </AccessibilityProvider>
      </body>
    </html>
  );
}
