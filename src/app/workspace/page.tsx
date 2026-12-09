import type { Metadata } from "next";
import { AuthGate } from "@/features/auth/AuthGate";
import { workspaceId } from "@/features/workspace/workspaceScope";
import { PresentationLibrary } from "@/features/workspace/PresentationLibrary";

export const metadata: Metadata = {
  title: "Workspace | Prezntly",
  description: "Your saved presentations, ready to open, manage and present again.",
  robots: { index: false, follow: false },
};

export default async function WorkspacePage({ searchParams }: {
  searchParams: Promise<{ workspace?: string | string[] }>;
}) {
  const scope = workspaceId((await searchParams).workspace);
  return <AuthGate><PresentationLibrary scope={scope} /></AuthGate>;
}
