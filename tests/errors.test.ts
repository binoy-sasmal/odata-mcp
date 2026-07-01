import { describe, it, expect } from "vitest";
import { mapError, timeoutError, invalidResponseError } from "../src/odata/errors.js";

describe("mapError — HTTP status mapping", () => {
  it("maps 404 to kind=not_found", () => {
    expect(mapError(404, null).kind).toBe("not_found");
  });

  it("maps 500 to kind=upstream_error", () => {
    expect(mapError(500, null).kind).toBe("upstream_error");
  });

  it("maps 502 to kind=upstream_error", () => {
    expect(mapError(502, null).kind).toBe("upstream_error");
  });

  it("maps 503 to kind=upstream_error", () => {
    expect(mapError(503, null).kind).toBe("upstream_error");
  });

  it("maps 504 to kind=upstream_error", () => {
    expect(mapError(504, null).kind).toBe("upstream_error");
  });

  it("maps 401 to kind=upstream_error", () => {
    expect(mapError(401, null).kind).toBe("upstream_error");
  });

  it("maps 403 to kind=upstream_error", () => {
    expect(mapError(403, null).kind).toBe("upstream_error");
  });

  it("maps an unrecognised 4xx to kind=upstream_error", () => {
    expect(mapError(422, null).kind).toBe("upstream_error");
  });

  it("produces a non-empty message for every mapped status", () => {
    for (const status of [404, 500, 502, 503, 504, 401, 403, 422]) {
      expect(mapError(status, null).message.length).toBeGreaterThan(0);
    }
  });

  it("does not leak internal body content into the error message", () => {
    const sensitiveBody = { stack: "secret trace at line 42", dbPassword: "hunter2" };
    const err = mapError(500, sensitiveBody);
    expect(err.message).not.toContain("secret trace");
    expect(err.message).not.toContain("hunter2");
  });
});

describe("timeoutError", () => {
  it("returns kind=timeout", () => {
    expect(timeoutError().kind).toBe("timeout");
  });

  it("returns a non-empty message", () => {
    expect(timeoutError().message.length).toBeGreaterThan(0);
  });
});

describe("invalidResponseError", () => {
  it("returns kind=invalid_response", () => {
    expect(invalidResponseError().kind).toBe("invalid_response");
  });

  it("returns a non-empty message", () => {
    expect(invalidResponseError().message.length).toBeGreaterThan(0);
  });
});
