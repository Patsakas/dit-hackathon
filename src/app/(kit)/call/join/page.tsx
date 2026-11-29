import type { Metadata } from "next";
import { Suspense } from "react";
import { JoinCall } from "./join";

export const metadata: Metadata = { title: "Μπες στην κλήση" };

// useSearchParams (το ?c= και ?as= του QR) θέλει <Suspense> με τα Cache Components.
export default function JoinCallPage() {
  return (
    <Suspense fallback={<p role="status" className="gf-empty">Σύνδεση…</p>}>
      <JoinCall />
    </Suspense>
  );
}
