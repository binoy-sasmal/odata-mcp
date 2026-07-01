import { z } from "zod";
import { buildQuery, type QueryParams } from "./query.js";
import { mapError, timeoutError, invalidResponseError, type ODataError } from "./errors.js";

export type Result<T> = { ok: true; data: T } | { ok: false; error: ODataError };

export type ODataEntity = Record<string, unknown>;

export type ODataClient = {
  searchEntities(entitySet: string, params: QueryParams): Promise<Result<ODataEntity[]>>;
  getEntityByKey(entitySet: string, key: string | number): Promise<Result<ODataEntity>>;
};

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

const collectionSchema = z.object({ value: z.array(z.record(z.unknown())) });
const entitySchema = z.record(z.unknown());

export function createODataClient({
  baseUrl,
  timeoutMs,
  fetchFn,
}: {
  baseUrl: string;
  timeoutMs: number;
  fetchFn: FetchFn;
}): ODataClient {
  const base = baseUrl.replace(/\/$/, "");

  async function request(url: string): Promise<Result<unknown>> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      const response = await fetchFn(url, { signal: controller.signal });
      clearTimeout(timer);

      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        return { ok: false, error: mapError(response.status, body) };
      }

      const json: unknown = await response.json();
      return { ok: true, data: json };
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        return { ok: false, error: timeoutError() };
      }
      throw err;
    }
  }

  return {
    async searchEntities(entitySet, params) {
      const query = buildQuery(params);
      const url = `${base}/${entitySet}${query ? `?${query}` : ""}`;
      const result = await request(url);
      if (!result.ok) return result;

      const parsed = collectionSchema.safeParse(result.data);
      if (!parsed.success) return { ok: false, error: invalidResponseError() };
      return { ok: true, data: parsed.data.value };
    },

    async getEntityByKey(entitySet, key) {
      const keyLiteral =
        typeof key === "string" ? `'${key.replace(/'/g, "''")}'` : String(key);
      const url = `${base}/${entitySet}(${keyLiteral})`;
      const result = await request(url);
      if (!result.ok) return result;

      const parsed = entitySchema.safeParse(result.data);
      if (!parsed.success) return { ok: false, error: invalidResponseError() };
      return { ok: true, data: parsed.data };
    },
  };
}
