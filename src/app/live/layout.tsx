import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Ζωντανή συζήτηση · UNIFY",
};

export default function LiveLayout({ children }: LayoutProps<"/live">) {
  return children;
}
