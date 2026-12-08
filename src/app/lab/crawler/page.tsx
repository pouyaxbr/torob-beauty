import { referralPages } from "../../../lib/beauty-crawler/referrals";
import CrawlerLab from "./viewer";

export default function Page() {
  return <CrawlerLab sources={Object.values(referralPages)} />;
}
