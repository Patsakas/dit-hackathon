import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/app-shell";
import { Romance } from "./romance";

export const metadata: Metadata = { title: "Έρωτας · 18+" };

// Cache Components: το params είναι Promise και διαβάζεται στον client μέσα σε <Suspense>.
export default function RomancePage({ params }: PageProps<"/romance/[conversationId]">) {
  return (
    <RequireSession>
      <Suspense fallback={<p role="status" className="gf-empty">Φόρτωση…</p>}>
        <Romance params={params} />
      </Suspense>
    </RequireSession>
  );
}
