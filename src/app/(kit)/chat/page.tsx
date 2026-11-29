import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { ConversationList } from "./conversation-list";

export const metadata: Metadata = { title: "Μηνύματα" };

export default function ChatPage() {
  return (
    <RequireSession>
      <ConversationList />
    </RequireSession>
  );
}
