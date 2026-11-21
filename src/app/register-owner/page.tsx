import type { Metadata } from "next";
import { RegisterOwnerScreen } from "@/components/auth/register-owner-screen";

export const metadata: Metadata = { title: "Mở quán" };

export default function RegisterOwnerPage() {
  return <RegisterOwnerScreen />;
}
