import { mode } from "../lib/integration";
import MixinPricing from "../components/mixin/pricing";
import Discovery from "../components/beauty/discovery";
export const dynamic = "force-dynamic";
export default function Page() {
  if (mode() === "mixin") return <MixinPricing />;
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Tehran",
  }).formatToParts(new Date());
  const get = (name: string) => parts.find((part) => part.type === name)?.value;
  return <Discovery today={`${get("year")}-${get("month")}-${get("day")}`} />;
}
