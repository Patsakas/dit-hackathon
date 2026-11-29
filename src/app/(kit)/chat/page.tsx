import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { KitFrame } from "@/components/kit-frame";
import { ConversationList } from "./conversation-list";

export const metadata: Metadata = { title: "Μηνύματα" };

export default function ChatPage() {
  return (
    <KitFrame label="Μηνύματα" tab="messages">
      <RequireSession>
        <ConversationList />
      </RequireSession>
    </KitFrame>
  );
}
