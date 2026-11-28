import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/app-shell";
import { PersonProfile } from "./person-profile";

export const metadata: Metadata = { title: "Προφίλ" };

// Cache Components: το params είναι Promise και διαβάζεται στον client μέσα σε <Suspense>.
export default function PersonPage({ params }: PageProps<"/people/[userId]">) {
  return (
    <RequireSession>
      <Suspense fallback={<p role="status" className="p-6 text-body text-ink-2">Φόρτωση προφίλ…</p>}>
        <PersonProfile params={params} />
      </Suspense>
    </RequireSession>
  );
}
