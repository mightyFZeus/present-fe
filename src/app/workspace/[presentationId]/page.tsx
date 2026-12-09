import type { Metadata } from "next";
import { AuthGate } from "@/features/auth/AuthGate";
import { canonicalPresentationId } from "@/features/workspace/libraryHelpers";
import { workspaceId } from "@/features/workspace/workspaceScope";
import { Workspace } from "@/features/workspace/Workspace";

export const metadata: Metadata = {
  title: "Presentation | Prezntly",
  description: "Review your prepared slides and explicitly start live following.",
  robots: { index: false, follow: false },
};

export default async function PresentationPage({
  params,
  searchParams,
}: {
  params: Promise<{ presentationId: string }>;
  searchParams?: Promise<{ workspace?: string | string[] }>;
}) {
  const presentationId = canonicalPresentationId((await params).presentationId);
  const scope = workspaceId((await searchParams)?.workspace);
  return <AuthGate><Workspace key={scope ? `${scope}:${presentationId}` : presentationId} presentationId={presentationId} scope={scope} /></AuthGate>;
}
