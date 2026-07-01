import { describe, it, expect } from "vitest";
import { searchProductsHandler } from "../src/tools/search-products.js";
import { getProductHandler } from "../src/tools/get-product.js";
import { listCategoriesHandler } from "../src/tools/list-categories.js";
import type { ODataClient } from "../src/odata/client.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

function firstText(result: CallToolResult): string {
  for (const item of result.content) {
    if (item.type === "text") return item.text;
  }
  return "";
}

// ── Fake client factory ───────────────────────────────────────────────────────

function makeClient(overrides?: Partial<ODataClient>): ODataClient {
  return {
    searchEntities: () => Promise.resolve({ ok: true as const, data: [] }),
    getEntityByKey: () => Promise.resolve({ ok: true as const, data: {} }),
    ...overrides,
  };
}

// ── searchProductsHandler ─────────────────────────────────────────────────────

describe("searchProductsHandler", () => {
  it("returns structuredContent.products on success", async () => {
    const rows = [{ ProductID: 1, ProductName: "Chai" }];
    const client = makeClient({
      searchEntities: () => Promise.resolve({ ok: true as const, data: rows }),
    });
    const result = await searchProductsHandler({}, client);
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ products: rows, count: 1 });
  });

  it("includes a text summary with the result count", async () => {
    const client = makeClient({
      searchEntities: () => Promise.resolve({ ok: true as const, data: [{ ProductID: 1 }] }),
    });
    const result = await searchProductsHandler({}, client);
    expect(firstText(result)).toContain("1");
  });

  it("passes search as a ProductName contains filter", async () => {
    let capturedSet = "";
    let capturedParams: unknown;
    const client = makeClient({
      searchEntities: (set, params) => {
        capturedSet = set;
        capturedParams = params;
        return Promise.resolve({ ok: true as const, data: [] });
      },
    });
    await searchProductsHandler({ search: "chai" }, client);
    expect(capturedSet).toBe("Products");
    expect(capturedParams).toMatchObject({
      filter: { field: "ProductName", op: "contains", value: "chai" },
    });
  });

  it("passes top and skip through to the client", async () => {
    let capturedParams: unknown;
    const client = makeClient({
      searchEntities: (_set, params) => {
        capturedParams = params;
        return Promise.resolve({ ok: true as const, data: [] });
      },
    });
    await searchProductsHandler({ top: 5, skip: 10 }, client);
    expect(capturedParams).toMatchObject({ top: 5, skip: 10 });
  });

  it("returns isError=true and includes the error kind when the client fails", async () => {
    const client = makeClient({
      searchEntities: () =>
        Promise.resolve({ ok: false as const, error: { kind: "not_found" as const, message: "Not found." } }),
    });
    const result = await searchProductsHandler({}, client);
    expect(result.isError).toBe(true);
    expect(firstText(result)).toContain("not_found");
  });
});

// ── getProductHandler ─────────────────────────────────────────────────────────

describe("getProductHandler", () => {
  it("returns structuredContent.product on success", async () => {
    const entity = { ProductID: 1, ProductName: "Chai" };
    const client = makeClient({
      getEntityByKey: () => Promise.resolve({ ok: true as const, data: entity }),
    });
    const result = await getProductHandler({ id: 1 }, client);
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ product: entity });
  });

  it("calls getEntityByKey on the Products entity set with the given id", async () => {
    let capturedSet = "";
    let capturedKey: string | number = 0;
    const client = makeClient({
      getEntityByKey: (set, key) => {
        capturedSet = set;
        capturedKey = key;
        return Promise.resolve({ ok: true as const, data: {} });
      },
    });
    await getProductHandler({ id: 42 }, client);
    expect(capturedSet).toBe("Products");
    expect(capturedKey).toBe(42);
  });

  it("returns isError=true when the client fails", async () => {
    const client = makeClient({
      getEntityByKey: () =>
        Promise.resolve({ ok: false as const, error: { kind: "not_found" as const, message: "Not found." } }),
    });
    const result = await getProductHandler({ id: 999 }, client);
    expect(result.isError).toBe(true);
    expect(firstText(result)).toContain("not_found");
  });
});

// ── listCategoriesHandler ─────────────────────────────────────────────────────

describe("listCategoriesHandler", () => {
  it("returns structuredContent.categories on success", async () => {
    const rows = [{ CategoryID: 1, CategoryName: "Beverages" }];
    const client = makeClient({
      searchEntities: () => Promise.resolve({ ok: true as const, data: rows }),
    });
    const result = await listCategoriesHandler({}, client);
    expect(result.isError).toBeFalsy();
    expect(result.structuredContent).toMatchObject({ categories: rows, count: 1 });
  });

  it("calls searchEntities on the Categories entity set", async () => {
    let capturedSet = "";
    const client = makeClient({
      searchEntities: (set) => {
        capturedSet = set;
        return Promise.resolve({ ok: true as const, data: [] });
      },
    });
    await listCategoriesHandler({}, client);
    expect(capturedSet).toBe("Categories");
  });

  it("returns isError=true when the client fails", async () => {
    const client = makeClient({
      searchEntities: () =>
        Promise.resolve({ ok: false as const, error: { kind: "upstream_error" as const, message: "Server error." } }),
    });
    const result = await listCategoriesHandler({}, client);
    expect(result.isError).toBe(true);
  });
});
