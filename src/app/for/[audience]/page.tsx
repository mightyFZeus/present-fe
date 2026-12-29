import { notFound } from "next/navigation";
import { AudiencePage } from "@/features/landing/Resources";
import { audiences } from "@/features/landing/resourceContent";
import { publicPageMetadata } from "@/lib/siteMetadata";

type Props = { params: Promise<{ audience: string }> };

async function getAudience({ params }: Props) {
  const { audience } = await params;
  return audiences.find(({ path }) => path === `/for/${audience}`) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const audience = await getAudience(props);
  return publicPageMetadata(
    audience.path,
    `Voice-controlled presentations for ${audience.role} | Klydie`,
    audience.description,
  );
}

export default async function Page(props: Props) {
  return <AudiencePage audience={await getAudience(props)} />;
}
