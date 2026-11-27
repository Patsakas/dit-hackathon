import type { Metadata } from "next";
import { ThemeGallery } from "./theme-gallery";

export const metadata: Metadata = { title: "Παραλλαγές εμφάνισης" };

export default function ThemesPage() {
  return <ThemeGallery />;
}
