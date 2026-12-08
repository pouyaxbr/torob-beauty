import SalonPage from "../../../../components/mixin/salon-page";

export default async function Page({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ source?: string | string[]; theme?: string | string[] }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const source = typeof query.source === "string" ? query.source : null;
  const mode = typeof query.theme === "string" ? query.theme : null;
  return <SalonPage slug={slug} entryTheme={{ source, mode }} />;
}
