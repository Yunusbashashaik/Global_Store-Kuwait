// Keep Kuwait running on the existing store until the GoDaddy cutover.
import { existsSync } from "node:fs";
import path from "node:path";

const storage = process.env.DB_ENGINE || "legacy";
const marker = path.join(process.env.DATA_DIR || "/local/global-store-kuwait-data", ".kuwait-mysql");
if (!["mysql", "legacy"].includes(storage)) throw new Error("Invalid DB_ENGINE");
if (storage === "legacy" && existsSync(marker)) throw new Error("MySQL already enabled. Restore DB_ENGINE=mysql.");
// Optional one-shot GoDaddy connectivity check, even if MySQL startup fails.
if (storage === "mysql" && process.env.KUWAIT_NETWORK_CHECK === "1") {
  try {
    const { checkNetwork } = await import("./server/src/networkCheck.js");
    console.info("Kuwait network check", JSON.stringify(await checkNetwork()));
  } catch {
    console.warn("Kuwait network check unavailable");
  }
}
const server = storage === "mysql"
  ? await import("./server/src/mysql/app.js")
  : await import("./server/src/index.js");
const app = (await server.startServer()) || server.app;
export default app;
