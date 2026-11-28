import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { BoundariesView } from "./boundaries-view";

export const metadata: Metadata = { title: "Τα όριά μου" };

export default function BoundariesPage() {
  return (
    <RequireSession>
      <BoundariesView />
    </RequireSession>
  );
}
