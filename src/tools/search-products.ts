import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ODataClient } from "../odata/client.js";
import type { QueryParams } from "../odata/query.js";

export const searchProductsInputShape = {
  search: z.string().optional().describe("Filter products by name (OData contains match)"),
  top: z.coerce.number().int().min(1).max(100).optional().describe("Maximum results to return (1–100)"),
  skip: z.coerce.number().int().min(0).optional().describe("Offset for pagination"),
};

export const searchProductsOutputSchema = z.object({
  products: z.array(z.record(z.unknown())),
  count: z.number(),
});

type Args = {
  search?: string | undefined;
  top?: number | undefined;
  skip?: number | undefined;
};

export async function searchProductsHandler(args: Args, client: ODataClient): Promise<CallToolResult> {
  const params: QueryParams = {};
  if (args.search !== undefined) {
    params.filter = { field: "ProductName", op: "contains", value: args.search };
  }
  if (args.top !== undefined) {
    params.top = args.top;
  }
  if (args.skip !== undefined) {
    params.skip = args.skip;
  }

  const result = await client.searchEntities("Products", params);
  if (!result.ok) {
    return {
      isError: true,
      content: [{ type: "text", text: `[${result.error.kind}] ${result.error.message}` }],
    };
  }

  const products = result.data;
  return {
    content: [{ type: "text", text: `Found ${products.length} product(s).` }],
    structuredContent: { products, count: products.length },
  };
}

export function registerSearchProducts(server: McpServer, client: ODataClient): void {
  server.registerTool(
    "search-products",
    {
      title: "Search Products",
      description: "Search the Northwind product catalogue. Optionally filter by name and paginate results.",
      inputSchema: searchProductsInputShape,
      outputSchema: searchProductsOutputSchema,
    },
    (args) => searchProductsHandler(args, client)
  );
}
