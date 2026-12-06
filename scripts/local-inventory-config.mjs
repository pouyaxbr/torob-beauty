import { existsSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
export function configureInventory() {
  const path = ".env.local";
  const content = existsSync(path) ? readFileSync(path, "utf8") : "";
  const defaults = {
    INVENTORY_SERVICE_URL: "http://127.0.0.1:3101",
    INVENTORY_SERVICE_KEY: randomBytes(32).toString("hex"),
    LOCAL_DEMO_INVENTORY: "1",
    DEMO_ADMIN_KEY: randomBytes(18).toString("hex"),
  };
  let configured = content;
  for (const [name, fallback] of Object.entries(defaults)) {
    const pattern = new RegExp(`^${name}=(.*)$`, "m");
    const found = configured.match(pattern);
    if (!found) configured += `\n${name}=${fallback}\n`;
    else if (
      !found[1].trim() ||
      found[1].trim() === '""' ||
      found[1].trim() === "''"
    )
      configured = configured.replace(pattern, `${name}=${fallback}`);
  }
  if (configured !== content) writeFileSync(path, configured, { mode: 0o600 });
  process.loadEnvFile(path);
  mkdirSync("work", { recursive: true });
  writeFileSync("work/demo-panel-key.txt", process.env.DEMO_ADMIN_KEY + "\n", {
    mode: 0o600,
  });
}
