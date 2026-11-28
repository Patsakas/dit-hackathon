import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Η φωνή μου · UNIFY",
};

export default function VoiceLayout({ children }: LayoutProps<"/voice">) {
  return children;
}
