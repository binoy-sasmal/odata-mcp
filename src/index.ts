import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig } from "./config.js";
import { createODataClient } from "./odata/client.js";
import { createServer } from "./server.js";

const config = loadConfig(process.env);

const client = createODataClient({
  baseUrl: config.baseUrl,
  timeoutMs: config.requestTimeoutMs,
  fetchFn: (url, init) => fetch(url, init),
});

const server = createServer(client);
const transport = new StdioServerTransport();

function shutdown(signal: string): void {
  console.error(`[odata-mcp] ${signal} received — shutting down.`);
  server
    .close()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

process.on("SIGINT", () => { shutdown("SIGINT"); });
process.on("SIGTERM", () => { shutdown("SIGTERM"); });

server.connect(transport).then(() => {
  console.error(`[odata-mcp] Listening over stdio. OData base: ${config.baseUrl}`);
}).catch((err: unknown) => {
  console.error("[odata-mcp] Failed to start:", err);
  process.exit(1);
});
