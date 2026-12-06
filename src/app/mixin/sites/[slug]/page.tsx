import ClubSite from "../../../../components/mixin/club-site";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ClubSite slug={slug} />;
}
