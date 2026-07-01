import { z } from "zod";

const NORTHWIND_V4 = "https://services.odata.org/V4/Northwind/Northwind.svc";

const configSchema = z.object({
  ODATA_BASE_URL: z.string().url().default(NORTHWIND_V4),
  ODATA_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),
});

export type Config = Readonly<{
  baseUrl: string;
  requestTimeoutMs: number;
}>;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const result = configSchema.safeParse(env);
  if (!result.success) {
    throw new Error(`Invalid configuration:\n${result.error.message}`);
  }
  return Object.freeze({
    baseUrl: result.data.ODATA_BASE_URL,
    requestTimeoutMs: result.data.ODATA_REQUEST_TIMEOUT_MS,
  });
}
