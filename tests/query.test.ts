import { describe, it, expect } from "vitest";
import { buildQuery } from "../src/odata/query.js";

describe("buildQuery", () => {
  // ── Empty params ─────────────────────────────────────────────────────────────

  it("returns empty string for empty params", () => {
    expect(buildQuery({})).toBe("");
  });

  // ── $filter — comparison operators ───────────────────────────────────────────

  it("builds eq filter with string value", () => {
    expect(buildQuery({ filter: { field: "ProductName", op: "eq", value: "Chai" } })).toBe(
      "$filter=ProductName eq 'Chai'"
    );
  });

  it("builds eq filter with numeric value (no quotes)", () => {
    expect(buildQuery({ filter: { field: "UnitPrice", op: "eq", value: 10 } })).toBe(
      "$filter=UnitPrice eq 10"
    );
  });

  it("builds ne filter", () => {
    expect(buildQuery({ filter: { field: "CategoryID", op: "ne", value: 1 } })).toBe(
      "$filter=CategoryID ne 1"
    );
  });

  it("builds gt filter", () => {
    expect(buildQuery({ filter: { field: "UnitPrice", op: "gt", value: 20 } })).toBe(
      "$filter=UnitPrice gt 20"
    );
  });

  it("builds lt filter", () => {
    expect(buildQuery({ filter: { field: "UnitPrice", op: "lt", value: 50 } })).toBe(
      "$filter=UnitPrice lt 50"
    );
  });

  it("builds ge filter", () => {
    expect(buildQuery({ filter: { field: "UnitsInStock", op: "ge", value: 10 } })).toBe(
      "$filter=UnitsInStock ge 10"
    );
  });

  it("builds le filter", () => {
    expect(buildQuery({ filter: { field: "UnitPrice", op: "le", value: 100 } })).toBe(
      "$filter=UnitPrice le 100"
    );
  });

  // ── $filter — contains ────────────────────────────────────────────────────────

  it("builds contains filter using OData function syntax", () => {
    expect(buildQuery({ filter: { field: "ProductName", op: "contains", value: "chai" } })).toBe(
      "$filter=contains(ProductName,'chai')"
    );
  });

  // ── String escaping ───────────────────────────────────────────────────────────

  it("escapes single quotes in string values by doubling them", () => {
    expect(buildQuery({ filter: { field: "ProductName", op: "eq", value: "O'Brien" } })).toBe(
      "$filter=ProductName eq 'O''Brien'"
    );
  });

  it("escapes single quotes inside contains values", () => {
    expect(
      buildQuery({ filter: { field: "ProductName", op: "contains", value: "O'Brien" } })
    ).toBe("$filter=contains(ProductName,'O''Brien')");
  });

  it("escapes multiple single quotes in the same value", () => {
    expect(buildQuery({ filter: { field: "Description", op: "eq", value: "it's a test's" } })).toBe(
      "$filter=Description eq 'it''s a test''s'"
    );
  });

  // ── $select ───────────────────────────────────────────────────────────────────

  it("builds select with a single field", () => {
    expect(buildQuery({ select: ["ProductName"] })).toBe("$select=ProductName");
  });

  it("builds select with multiple fields as a comma-separated list", () => {
    expect(buildQuery({ select: ["ProductName", "UnitPrice", "CategoryID"] })).toBe(
      "$select=ProductName,UnitPrice,CategoryID"
    );
  });

  // ── $orderby ──────────────────────────────────────────────────────────────────

  it("builds orderBy ascending", () => {
    expect(buildQuery({ orderBy: { field: "ProductName", direction: "asc" } })).toBe(
      "$orderby=ProductName asc"
    );
  });

  it("builds orderBy descending", () => {
    expect(buildQuery({ orderBy: { field: "UnitPrice", direction: "desc" } })).toBe(
      "$orderby=UnitPrice desc"
    );
  });

  // ── $top / $skip ──────────────────────────────────────────────────────────────

  it("builds top", () => {
    expect(buildQuery({ top: 10 })).toBe("$top=10");
  });

  it("builds skip", () => {
    expect(buildQuery({ skip: 5 })).toBe("$skip=5");
  });

  it("builds top and skip together", () => {
    expect(buildQuery({ top: 10, skip: 20 })).toBe("$top=10&$skip=20");
  });

  it("includes skip=0 (zero is a valid offset, not absent)", () => {
    expect(buildQuery({ skip: 0 })).toBe("$skip=0");
  });

  // ── Combined ──────────────────────────────────────────────────────────────────

  it("combines all clauses in order: filter, select, orderby, top, skip", () => {
    expect(
      buildQuery({
        filter: { field: "UnitPrice", op: "gt", value: 20 },
        select: ["ProductName", "UnitPrice"],
        orderBy: { field: "UnitPrice", direction: "asc" },
        top: 5,
        skip: 0,
      })
    ).toBe(
      "$filter=UnitPrice gt 20&$select=ProductName,UnitPrice&$orderby=UnitPrice asc&$top=5&$skip=0"
    );
  });

  // ── No trailing / leading ampersand ───────────────────────────────────────────

  it("has no leading ampersand when only one clause is present", () => {
    expect(buildQuery({ top: 3 })).not.toMatch(/^&/);
  });

  it("has no trailing ampersand when only one clause is present", () => {
    expect(buildQuery({ top: 3 })).not.toMatch(/&$/);
  });

  it("has no trailing ampersand in a multi-clause query", () => {
    const result = buildQuery({ top: 3, skip: 6 });
    expect(result).not.toMatch(/&$/);
  });
});
