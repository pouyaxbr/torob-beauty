import { allowed, database, json, mode } from "../../../../lib/integration";
export async function POST(request: Request) {
  if (mode() !== "mixin") return json({ error: "not_found" }, 404);
  if (!allowed(request, "DEMO_ADMIN_KEY")) return json({ error: "unauthorized" }, 401);
  try {
    const { slotId, available } = await request.json();
    if (typeof slotId !== "string" || typeof available !== "boolean") return json({ error: "invalid_input" }, 400);
    const result = await database("availability", [slotId, available]);
    return json(result, result.ok ? 200 : 409);
  } catch { return json({ error: "update_failed" }, 503); }
}
