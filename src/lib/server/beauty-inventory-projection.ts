import { onlineDatabase } from "./database";
import { createInventoryReceiver } from "./inventory-webhook";

let pending: Promise<Awaited<ReturnType<typeof createInventoryReceiver>>> | undefined;

export function beautyInventoryProjection() {
  const connection = process.env.BEAUTY_PROJECTION_DATABASE_URL;
  const secret = process.env.MIXIN_WEBHOOK_SECRET;
  if (process.env.SITE_MODE === "mixin" || !connection || !secret) return undefined;
  if (!pending) {
    const { db, close } = onlineDatabase(connection);
    pending = createInventoryReceiver(db, secret).catch(async error => {
      pending = undefined;
      await close();
      throw error;
    });
  }
  return pending;
}
