import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/app-shell";
import { Call } from "./call";

export const metadata: Metadata = { title: "Βιντεοκλήση" };

// Cache Components: το params είναι Promise και διαβάζεται στον client μέσα σε <Suspense>.
export default function CallPage({ params }: PageProps<"/call/[conversationId]">) {
  return (
    <RequireSession>
      <Suspense fallback={<p role="status" className="gf-empty">Σύνδεση στην κλήση…</p>}>
        <Call params={params} />
      </Suspense>
    </RequireSession>
  );
}
