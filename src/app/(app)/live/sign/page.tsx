import type { Metadata } from "next";
import { SignTeacher } from "./sign-teacher";

export const metadata: Metadata = { title: "Δίδαξε νοήματα" };

export default function SignPage() {
  return <SignTeacher />;
}
