import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { ODataClient } from "./odata/client.js";
import { registerSearchProducts } from "./tools/search-products.js";
import { registerGetProduct } from "./tools/get-product.js";
import { registerListCategories } from "./tools/list-categories.js";

const VERSION = "0.1.0";

export function createServer(client: ODataClient): McpServer {
  const server = new McpServer({ name: "odata-mcp", version: VERSION });

  registerSearchProducts(server, client);
  registerGetProduct(server, client);
  registerListCategories(server, client);

  return server;
}
