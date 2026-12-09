import { database, json, mixin, mode } from "../../../lib/integration";
export async function GET() {
  try {
    if (mode() === "beauty") {
      const response = await mixin("/api/slots");
      if (!response.ok) return json({ error: "upstream_unavailable" }, 503);
      return json(await response.json());
    }
    // Public test inventory has no personal information. Integration uses the same endpoint.
    return json(await database("slots"));
  } catch { return json({ error: "service_unavailable" }, 503); }
}
