import { json, mode } from "../../../lib/integration";
export async function GET() { return json({ service: mode(), purpose: "deployment-probe" }); }
