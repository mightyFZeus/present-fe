import { notFound } from "next/navigation";
import { ResourceGuide } from "@/features/landing/Resources";
import { guides } from "@/features/landing/resourceContent";
import { publicPageMetadata } from "@/lib/siteMetadata";

type Props = { params: Promise<{ slug: string }> };

async function getGuide({ params }: Props) {
  const { slug } = await params;
  return guides.find(({ path }) => path === `/resources/${slug}`) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const guide = await getGuide(props);
  return publicPageMetadata(guide.path, `${guide.heading} ${guide.emphasis} | Klydie`, guide.description);
}

export default async function Page(props: Props) {
  return <ResourceGuide guide={await getGuide(props)} />;
}
