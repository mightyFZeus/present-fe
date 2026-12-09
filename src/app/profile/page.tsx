import type { Metadata } from "next";

import { AuthGate } from "@/features/auth/AuthGate";
import { Profile } from "@/features/profile/Profile";

export const metadata: Metadata = {
  title: "Profile | Prezntly",
  robots: { index: false, follow: false },
};

export default function ProfilePage() {
  return <AuthGate><Profile /></AuthGate>;
}
