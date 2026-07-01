import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ODataClient } from "../odata/client.js";

export const getProductInputShape = {
  id: z.coerce.number().int().positive().describe("The numeric Product ID (e.g. 1 for Chai)"),
};

export const getProductOutputSchema = z.object({
  product: z.record(z.unknown()),
});

export async function getProductHandler(
  args: { id: number },
  client: ODataClient
): Promise<CallToolResult> {
  const result = await client.getEntityByKey("Products", args.id);
  if (!result.ok) {
    return {
      isError: true,
      content: [{ type: "text", text: `[${result.error.kind}] ${result.error.message}` }],
    };
  }

  return {
    content: [{ type: "text", text: `Product ${String(args.id)} retrieved.` }],
    structuredContent: { product: result.data },
  };
}

export function registerGetProduct(server: McpServer, client: ODataClient): void {
  server.registerTool(
    "get-product",
    {
      title: "Get Product",
      description: "Retrieve a single Northwind product by its numeric ID.",
      inputSchema: getProductInputShape,
      outputSchema: getProductOutputSchema,
    },
    (args) => getProductHandler(args, client)
  );
}
