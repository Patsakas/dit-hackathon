import type { Metadata } from "next";
import { RequireSession } from "@/components/app-shell";
import { DiscoverList } from "./discover-list";

export const metadata: Metadata = { title: "Άτομα κοντά σου" };

export default function DiscoverPage() {
  return (
    <RequireSession>
      <DiscoverList />
    </RequireSession>
  );
}
