import type { Metadata } from "next";
import "../live/_components/tokens.css";

// Το «· UNIFY» το προσθέτει το template του root layout (frontend).
export const metadata: Metadata = {
  title: "Η φωνή μου",
};

export default function VoiceLayout({ children }: LayoutProps<"/voice">) {
  return children;
}
