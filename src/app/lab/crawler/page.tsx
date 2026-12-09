import { referralPages } from "../../../lib/beauty-crawler/referrals";
import CrawlerLab from "./viewer";

export default async function Page({ searchParams }: {
  searchParams: Promise<{ source?: string; date?: string }>;
}) {
  const { source, date } = await searchParams;
  return <CrawlerLab sources={Object.values(referralPages)}
    initialUrl={source === "loooi" ? referralPages.loooi : ""}
    initialDate={typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ""} />;
}
