import { setTimeout as delay } from "node:timers/promises";
import { serviceUrl } from "../src/lib/service-url.ts";

const base = process.env.INVENTORY_SERVICE_URL;
const key = process.env.INVENTORY_SERVICE_KEY;
if (!base || !key) throw new Error("Inventory service configuration is required");
const once = process.argv.includes("--once");
do {
  try {
    const response = await fetch(serviceUrl("/inventory-webhook-deliver", base), {
      method: "POST",
      headers: { authorization: `Bearer ${key}` },
      redirect: "error",
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Inventory service returned ${response.status}`);
    const { delivery } = await response.json();
    if (once || delivery !== "idle") console.log(delivery);
    if (delivery === "disabled" || (once && delivery === "retry")) process.exitCode = 1;
    if (delivery === "disabled") break;
  } catch (error) {
    console.error(error.message);
    if (once) process.exitCode = 1;
  }
  if (!once) await delay(5000);
} while (!once);
