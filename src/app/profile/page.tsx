import type { Metadata } from "next";

import { AuthGate } from "@/features/auth/AuthGate";
import { Profile } from "@/features/profile/Profile";
import { workspaceId } from "@/features/workspace/workspaceScope";

export const metadata: Metadata = {
  title: "Profile | Prezntly",
  robots: { index: false, follow: false },
};

export default async function ProfilePage({ searchParams }: {
  searchParams?: Promise<{ workspace?: string | string[] }>;
}) {
  const scope = workspaceId((await searchParams)?.workspace);
  return <AuthGate><Profile scope={scope} /></AuthGate>;
}
