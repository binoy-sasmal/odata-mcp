import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import type { ODataClient } from "../odata/client.js";
import type { QueryParams } from "../odata/query.js";

export const listCategoriesInputShape = {
  top: z.coerce.number().int().min(1).max(200).optional().describe("Maximum number of categories to return"),
};

export const listCategoriesOutputSchema = z.object({
  categories: z.array(z.record(z.unknown())),
  count: z.number(),
});

type Args = { top?: number | undefined };

export async function listCategoriesHandler(args: Args, client: ODataClient): Promise<CallToolResult> {
  const params: QueryParams = {};
  if (args.top !== undefined) {
    params.top = args.top;
  }

  const result = await client.searchEntities("Categories", params);
  if (!result.ok) {
    return {
      isError: true,
      content: [{ type: "text", text: `[${result.error.kind}] ${result.error.message}` }],
    };
  }

  const categories = result.data;
  return {
    content: [{ type: "text", text: `Found ${categories.length} category(s).` }],
    structuredContent: { categories, count: categories.length },
  };
}

export function registerListCategories(server: McpServer, client: ODataClient): void {
  server.registerTool(
    "list-categories",
    {
      title: "List Categories",
      description: "List all Northwind product categories.",
      inputSchema: listCategoriesInputShape,
      outputSchema: listCategoriesOutputSchema,
    },
    (args) => listCategoriesHandler(args, client)
  );
}
