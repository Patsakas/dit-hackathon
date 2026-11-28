import type { Metadata } from "next";
import { Suspense } from "react";
import { RequireSession } from "@/components/app-shell";
import { Conversation } from "./conversation";

export const metadata: Metadata = { title: "Συνομιλία" };

// Cache Components: το params είναι Promise και διαβάζεται στον client μέσα σε <Suspense>.
export default function ConversationPage({ params }: PageProps<"/chat/[conversationId]">) {
  return (
    <RequireSession>
      <Suspense fallback={<p role="status" className="p-6 text-body text-ink-2">Φόρτωση συνομιλίας…</p>}>
        <Conversation params={params} />
      </Suspense>
    </RequireSession>
  );
}
