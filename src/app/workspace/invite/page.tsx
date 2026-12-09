import type { Metadata } from "next";
import { WorkspaceInvite } from "@/features/workspace/WorkspaceInvite";

export const metadata: Metadata = {
  title: "Join a workspace | Prezntly",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function WorkspaceInvitePage() {
  return <WorkspaceInvite />;
}
