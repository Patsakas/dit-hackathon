import type { Metadata } from "next";
import { Suspense } from "react";
import { KitFrame } from "@/components/kit-frame";
import { PlacesView } from "./places-view";

export const metadata: Metadata = { title: "Προσβάσιμοι χώροι · UNIFY" };

// Ιδιοκτησία: branch `backend` (κάθετο κομμάτι P2). Το οπτικό polish γίνεται από το frontend μετά το merge.
export default function PlacesPage() {
  // useSearchParams (το ?with=) θέλει <Suspense> με τα Cache Components.
  return (
    <KitFrame label="Μέρος για τους δυο σας" tab="messages">
      <Suspense fallback={<p role="status" className="p-6">Φόρτωση χώρων…</p>}>
        <PlacesView />
      </Suspense>
    </KitFrame>
  );
}
