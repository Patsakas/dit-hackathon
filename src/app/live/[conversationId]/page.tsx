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
        <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
          <h1 className="text-3xl font-bold">Ζωντανή συζήτηση</h1>
          <output aria-live="polite" className="block">Φόρτωση…</output>
        </main>
      }
    >
      <LiveRoomScreen params={params} />
    </Suspense>
  );
}
