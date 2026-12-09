import { beautyInventoryProjection } from "../../../../lib/server/beauty-inventory-projection";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const receiver = await beautyInventoryProjection();
    return receiver ? await receiver.receive(request) : new Response(null, { status: 404 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
