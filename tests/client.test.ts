import { describe, it, expect } from "vitest";
import { createODataClient, type FetchFn } from "../src/odata/client.js";

const BASE_URL = "https://example.com/odata";

function makeFetch(status: number, body: unknown): FetchFn {
  return (_url, _init) =>
    Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    } as Response);
}

const abortingFetch: FetchFn = () =>
  Promise.reject(new DOMException("The operation was aborted.", "AbortError"));

// ── searchEntities ────────────────────────────────────────────────────────────

describe("searchEntities", () => {
  it("returns ok=true with the entity array on a valid OData collection response", async () => {
    const rows = [
      { ProductID: 1, ProductName: "Chai" },
      { ProductID: 2, ProductName: "Chang" },
    ];
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(200, { value: rows }),
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(rows);
  });

  it("returns ok=false / kind=not_found on a 404", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(404, null),
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("not_found");
  });

  it("returns ok=false / kind=upstream_error on a 500", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(500, null),
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("upstream_error");
  });

  it("returns ok=false / kind=invalid_response when body has no 'value' property", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(200, { notOData: true }),
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("invalid_response");
  });

  it("returns ok=false / kind=invalid_response when 'value' is not an array", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(200, { value: "oops" }),
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("invalid_response");
  });

  it("returns ok=false / kind=timeout when fetch throws an AbortError", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: abortingFetch,
    });
    const result = await client.searchEntities("Products", {});
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("timeout");
  });

  it("appends the OData query string when params are given", async () => {
    let capturedUrl = "";
    const capturingFetch: FetchFn = (url) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ value: [] }),
      } as Response);
    };
    const client = createODataClient({ baseUrl: BASE_URL, timeoutMs: 5000, fetchFn: capturingFetch });
    await client.searchEntities("Products", { top: 5 });
    expect(capturedUrl).toContain("?$top=5");
  });

  it("omits the query string entirely when params are empty", async () => {
    let capturedUrl = "";
    const capturingFetch: FetchFn = (url) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ value: [] }),
      } as Response);
    };
    const client = createODataClient({ baseUrl: BASE_URL, timeoutMs: 5000, fetchFn: capturingFetch });
    await client.searchEntities("Products", {});
    expect(capturedUrl).not.toContain("?");
  });
});

// ── getEntityByKey ────────────────────────────────────────────────────────────

describe("getEntityByKey", () => {
  it("returns ok=true with the entity on a successful response", async () => {
    const entity = { ProductID: 1, ProductName: "Chai" };
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(200, entity),
    });
    const result = await client.getEntityByKey("Products", 1);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toEqual(entity);
  });

  it("returns ok=false / kind=not_found on a 404", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(404, null),
    });
    const result = await client.getEntityByKey("Products", 999);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("not_found");
  });

  it("returns ok=false / kind=invalid_response when body is not an object", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: makeFetch(200, "not-an-object"),
    });
    const result = await client.getEntityByKey("Products", 1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("invalid_response");
  });

  it("returns ok=false / kind=timeout when fetch throws an AbortError", async () => {
    const client = createODataClient({
      baseUrl: BASE_URL,
      timeoutMs: 5000,
      fetchFn: abortingFetch,
    });
    const result = await client.getEntityByKey("Products", 1);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe("timeout");
  });

  it("wraps string keys in OData single quotes in the URL", async () => {
    let capturedUrl = "";
    const capturingFetch: FetchFn = (url) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ CategoryID: 1 }),
      } as Response);
    };
    const client = createODataClient({ baseUrl: BASE_URL, timeoutMs: 5000, fetchFn: capturingFetch });
    await client.getEntityByKey("Categories", "Beverages");
    expect(capturedUrl).toContain("Categories('Beverages')");
  });

  it("uses numeric keys without quotes in the URL", async () => {
    let capturedUrl = "";
    const capturingFetch: FetchFn = (url) => {
      capturedUrl = url;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ ProductID: 42 }),
      } as Response);
    };
    const client = createODataClient({ baseUrl: BASE_URL, timeoutMs: 5000, fetchFn: capturingFetch });
    await client.getEntityByKey("Products", 42);
    expect(capturedUrl).toContain("Products(42)");
  });
});
