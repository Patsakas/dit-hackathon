import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { ProfileView } from "./profile-view";

export const metadata: Metadata = { title: "Το προφίλ μου" };

export default function ProfilePage() {
  return (
    <RequireSession>
      <ProfileView />
    </RequireSession>
  );
}
