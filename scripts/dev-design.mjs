import { spawn } from "node:child_process";
import { configureInventory } from "./local-inventory-config.mjs";
configureInventory();
const children = [];
async function running() {
  try {
    const r = await fetch(
      new URL("/inventory", process.env.INVENTORY_SERVICE_URL),
      {
        headers: {
          authorization: `Bearer ${process.env.INVENTORY_SERVICE_KEY}`,
        },
        signal: AbortSignal.timeout(700),
      },
    );
    return r.ok;
  } catch {
    return false;
  }
}
if (!(await running())) {
  const inventory = spawn(process.execPath, ["scripts/inventory-server.mjs"], {
    stdio: "inherit",
    env: process.env,
  });
  children.push(inventory);
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (await running()) {
      ready = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!ready) {
    inventory.kill();
    throw new Error("Shared inventory did not start");
  }
}
const next = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--hostname",
    "0.0.0.0",
    "--port",
    "3000",
  ],
  { stdio: "inherit", env: { ...process.env, SITE_MODE: "beauty" } },
);
children.push(next);
function stop() {
  children.forEach((child) => child.kill("SIGTERM"));
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
next.on("exit", (code) => {
  stop();
  process.exitCode = code || 0;
});
