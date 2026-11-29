import type { Metadata } from "next";
import "./_components/tokens.css";

// Το «· UNIFY» το προσθέτει το template του root layout (frontend).
export const metadata: Metadata = {
  title: "Ζωντανή συζήτηση",
};

export default function LiveLayout({ children }: LayoutProps<"/live">) {
  return children;
}
