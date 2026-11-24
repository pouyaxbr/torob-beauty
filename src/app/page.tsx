import { mode } from "../lib/integration";
import Probe from "./probe";

export const dynamic = "force-dynamic";

export default function Page() {
  return <main><p>تست زیرساخت · داده آزمایشی</p><h1>{mode() === "mixin" ? "شبیه‌ساز میکسین" : "ترب اسپورت"}</h1>
    <p>این صفحه فقط برای آزمون اتصال، تغییر ظرفیت و رزرو همزمان است؛ رابط نهایی محصول نیست.</p>
    <Probe mode={mode()} />
  </main>;
}
