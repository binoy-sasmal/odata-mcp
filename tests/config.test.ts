import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("parses a fully specified valid env", () => {
    const config = loadConfig({
      ODATA_BASE_URL: "https://example.com/odata",
      ODATA_REQUEST_TIMEOUT_MS: "5000",
    });
    expect(config.baseUrl).toBe("https://example.com/odata");
    expect(config.requestTimeoutMs).toBe(5000);
  });

  it("falls back to Northwind default URL when ODATA_BASE_URL is absent", () => {
    const config = loadConfig({});
    expect(config.baseUrl).toBe("https://services.odata.org/V4/Northwind/Northwind.svc");
  });

  it("falls back to 10000ms timeout when ODATA_REQUEST_TIMEOUT_MS is absent", () => {
    const config = loadConfig({});
    expect(config.requestTimeoutMs).toBe(10000);
  });

  it("throws on an invalid (non-http) URL", () => {
    expect(() => loadConfig({ ODATA_BASE_URL: "not-a-url" })).toThrow();
  });

  it("throws on a non-numeric timeout string", () => {
    expect(() => loadConfig({ ODATA_REQUEST_TIMEOUT_MS: "abc" })).toThrow();
  });

  it("throws on a zero timeout", () => {
    expect(() => loadConfig({ ODATA_REQUEST_TIMEOUT_MS: "0" })).toThrow();
  });

  it("throws on a negative timeout", () => {
    expect(() => loadConfig({ ODATA_REQUEST_TIMEOUT_MS: "-1" })).toThrow();
  });

  it("returns a frozen (immutable) config object", () => {
    const config = loadConfig({});
    expect(Object.isFrozen(config)).toBe(true);
  });
});
