/**
 * /live/[conversationId]: ΤΟ DEMO. Ιδιοκτησία: branch `ai-bridge`.
 * Μικρό server page που περνάει το `params` (Promise) σε client component μέσα σε <Suspense>
 * (Cache Components, βλ. CLAUDE.md §3).
 */

import { Suspense } from "react";
import { LiveRoomScreen } from "./LiveRoomScreen";

export default function LivePage({ params }: PageProps<"/live/[conversationId]">) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
          <h1 className="text-3xl font-bold">Ζωντανή συζήτηση</h1>
          <p role="status">Φόρτωση…</p>
        </div>
      }
    >
      <LiveRoomScreen params={params} />
    </Suspense>
  );
}
