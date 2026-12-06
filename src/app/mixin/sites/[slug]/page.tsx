import SalonPage from "../../../../components/mixin/salon-page";
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <SalonPage slug={slug} />;
}
