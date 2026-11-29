import type { Metadata } from "next";
import { Preview } from "./preview";

export const metadata: Metadata = { title: "Γέφυρα · οθόνες του UI kit" };

// Οι 7 οθόνες του UI kit ΑΥΤΟΥΣΙΕΣ, με τα δείγματα δεδομένων του: σημείο αναφοράς για τις πραγματικές οθόνες.
export default function GefyraPreviewPage() {
  return <Preview />;
}
