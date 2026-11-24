import { allowed, database, json, mixin, mode } from "../../../lib/integration";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export async function POST(request: Request) {
  const service = mode();
  if (!allowed(request, service === "sport" ? "DEMO_ADMIN_KEY" : "INTEGRATION_SECRET")) return json({ error: "unauthorized" }, 401);
  try {
    const { slotId, requestId } = await request.json();
    if (!uuid.test(slotId ?? "") || !uuid.test(requestId ?? "")) return json({ error: "invalid_input" }, 400);
    if (service === "sport") {
      const response = await mixin("/api/reservations", { method: "POST", body: JSON.stringify({ slotId, requestId }) });
      return json(await response.json(), response.status);
    }
    const result = await database("rpc/probe_reserve", { method: "POST", body: JSON.stringify({ p_slot_id: slotId, p_request_id: requestId }) });
    return json(result, result.ok ? 200 : 409);
  } catch { return json({ error: "reservation_unconfirmed" }, 503); }
}
