import { mode } from "../../../lib/integration";
import Probe from "../../probe";
export const dynamic = "force-dynamic";
export default function ConnectionLab() {
  return (
    <main className="probe-shell">
      <p>تست زیرساخت · داده آزمایشی</p>
      <h1>{mode() === "mixin" ? "شبیه ساز میکسین" : "ترب اسپورت"}</h1>
      <p>این صفحه برای آزمون اتصال و رزرو همزمان است.</p>
      <Probe mode={mode()} />
    </main>
  );
}
