import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { CommunityView } from "./community-view";

export const metadata: Metadata = { title: "Κοινότητα" };

export default function CommunityPage() {
  return (
    <RequireSession>
      <CommunityView />
    </RequireSession>
  );
}
