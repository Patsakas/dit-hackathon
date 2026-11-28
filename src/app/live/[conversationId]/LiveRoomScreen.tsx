"use client";

import { use } from "react";
import { DemoSignIn, useSession } from "../_components/session";
import { LiveRoom } from "./LiveRoom";

function safeDecode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function LiveRoomScreen({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = use(params);
  const session = useSession();

  if (session.status === "ready") {
    return <LiveRoom conversationId={safeDecode(conversationId)} me={session.me} myProfile={session.profile} />;
  }
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-4 sm:p-8">
      <h1 className="text-3xl font-bold">Ζωντανή συζήτηση</h1>
      {session.status === "loading" ? <output aria-live="polite" className="block">Φόρτωση…</output> : <DemoSignIn onSignedIn={session.reload} />}
    </main>
  );
}
