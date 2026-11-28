import type { Metadata } from "next";
import { PlacesView } from "./places-view";

export const metadata: Metadata = { title: "Προσβάσιμοι χώροι · UNIFY" };

// Ιδιοκτησία: branch `backend` (κάθετο κομμάτι P2). Το οπτικό polish γίνεται από το frontend μετά το merge.
export default function PlacesPage() {
  return <PlacesView />;
}
