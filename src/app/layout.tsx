import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// Inter: υποστηρίζει ελληνικούς χαρακτήρες
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "greek"],
});

export const metadata: Metadata = {
  title: "UNIFY · Διαφορετικές ικανότητες. Μία συζήτηση.",
  description:
    "Κοινωνική πλατφόρμα για άτομα με αναπηρία, με AI γέφυρα επικοινωνίας που προσαρμόζεται στον παραλήπτη.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="el" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
