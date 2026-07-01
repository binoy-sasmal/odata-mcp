# odata-mcp

An MCP (Model Context Protocol) server that exposes a read-only OData v4 service as typed agent tools. Ships pre-configured against the public [Northwind v4 service](https://services.odata.org/V4/Northwind/Northwind.svc), but the base URL is fully configurable.

---

## Architecture

The project is structured in four layers, each with a single responsibility:

```
src/
├── odata/
│   ├── query.ts      # Pure: QueryParams → OData query string
│   ├── errors.ts     # Pure: HTTP status / transport → typed ODataError
│   └── client.ts     # HTTP: fetch-injected OData client, returns Result<T>
├── tools/
│   ├── search-products.ts
│   ├── get-product.ts
│   └── list-categories.ts
├── server.ts         # Wires tools onto McpServer, no transport
├── config.ts         # Zod-validated env config
└── index.ts          # Entry: config → client → server → StdioTransport
```

**The `src/odata/` layer knows nothing about MCP.** `query.ts` and `errors.ts` are pure functions with no I/O; `client.ts` accepts fetch as a constructor argument. This means the core can be unit-tested without a live MCP connection, a running server, or real network calls. Tool handlers in `src/tools/` receive the OData client by dependency injection for the same reason.

---

## Quickstart

### 1. Install

```bash
npm install
```

### 2. Configure (optional)

| Variable | Default | Description |
|---|---|---|
| `ODATA_BASE_URL` | `https://services.odata.org/V4/Northwind/Northwind.svc` | OData service root |
| `ODATA_REQUEST_TIMEOUT_MS` | `10000` | Per-request timeout in ms |

### 3. Build and run

```bash
npm run build
npm start
```

The server communicates over **stdio** (JSON-RPC 2.0). All diagnostic output goes to **stderr**; stdout carries only protocol traffic.

### 4. Connect via MCP Inspector

```bash
npx @modelcontextprotocol/inspector node dist/index.js
```

Open the printed URL in your browser to explore and call the tools interactively.

### 5. Wire into an MCP host

Add to your MCP host's server config (e.g. Claude Desktop `claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "odata-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/odata-mcp/dist/index.js"],
      "env": {
        "ODATA_BASE_URL": "https://services.odata.org/V4/Northwind/Northwind.svc"
      }
    }
  }
}
```

---

## Tool reference

### `search-products`

Search the Northwind product catalogue with an optional name filter and pagination.

**Input**

| Field | Type | Required | Description |
|---|---|---|---|
| `search` | `string` | No | Filter by product name (OData `contains` match) |
| `top` | `number` | No | Max results to return (1–100) |
| `skip` | `number` | No | Pagination offset |

**Output**

```json
{
  "products": [
    {
      "ProductID": 1,
      "ProductName": "Chai",
      "SupplierID": 1,
      "CategoryID": 1,
      "QuantityPerUnit": "10 boxes x 20 bags",
      "UnitPrice": 18.0,
      "UnitsInStock": 39,
      "UnitsOnOrder": 0,
      "ReorderLevel": 10,
      "Discontinued": false
    }
  ],
  "count": 1
}
```

**Example call** — `{ "search": "chai" }`

---

### `get-product`

Retrieve a single product by its numeric ID.

**Input**

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | `number` | Yes | Numeric Product ID (e.g. `1` for Chai) |

**Output**

```json
{
  "product": {
    "ProductID": 1,
    "ProductName": "Chai",
    "UnitPrice": 18.0,
    "UnitsInStock": 39,
    "Discontinued": false
  }
}
```

**Example call** — `{ "id": 1 }`

---

### `list-categories`

List all Northwind product categories.

**Input**

| Field | Type | Required | Description |
|---|---|---|---|
| `top` | `number` | No | Max categories to return (1–200) |

**Output**

```json
{
  "categories": [
    { "CategoryID": 1, "CategoryName": "Beverages", "Description": "Soft drinks, coffees, teas, beers, and ales" },
    { "CategoryID": 2, "CategoryName": "Condiments", "Description": "Sweet and savory sauces, relishes, spreads, and seasonings" }
  ],
  "count": 8
}
```

**Example call** — `{}`

---

## Configuration

| Variable | Default | Description |
|---|---|---|
| `ODATA_BASE_URL` | `https://services.odata.org/V4/Northwind/Northwind.svc` | Root URL of the OData v4 service. Must be a valid URL. |
| `ODATA_REQUEST_TIMEOUT_MS` | `10000` | Per-request abort timeout in milliseconds. Must be a positive integer. |

Both variables are validated at startup via Zod. An invalid value causes the process to exit with a clear error rather than failing silently at runtime.

---

## Testing

```bash
npm test                  # run once
npm run test:watch        # watch mode
npm test -- --coverage    # with v8 coverage report
```

### What is tested and why

| Layer | Test file | What it covers |
|---|---|---|
| Config | `tests/config.test.ts` | Valid env, missing values fall back to defaults, invalid URL or timeout throws |
| Query builder | `tests/query.test.ts` | Every operator, string/number quoting, `contains` syntax, `select`/`orderBy`/`top`/`skip`, empty params, single-quote escaping |
| Error mapper | `tests/errors.test.ts` | Every HTTP status class maps to the right `kind`; body details never leak into messages; `timeoutError` and `invalidResponseError` factories |
| OData client | `tests/client.test.ts` | Success parsing, 404/500 handling, timeout/abort, malformed body, URL construction for numeric and string keys — **no real network** |
| Tool handlers | `tests/search-products.handler.test.ts` | All three handlers called with fake `ODataClient`; correct `structuredContent` on success, `isError: true` on failure — **no MCP server** |

These seams were chosen because they represent the points where bugs are most likely and most expensive: query string correctness, HTTP error classification, response parsing, and the translation between OData results and MCP tool output. Keeping the core layers free of MCP and network dependencies means the tests are fast, deterministic, and require no test doubles for external systems.

The test suite follows a TDD workflow: tests were written before each implementation, and all tests were verified to fail before the implementation was added.

---

## Design decisions

**Read-only.** The server exposes only `GET`-equivalent OData operations. Write tools (`POST`, `PATCH`, `DELETE`) were intentionally excluded — agents that can query data are already useful, and adding mutation introduces a much larger surface area of risk that would require auth, audit logging, and careful scoping to do responsibly.

**Single service.** The server is configured against one OData endpoint. Supporting multiple services would require a routing layer, per-service auth configuration, and a more complex tool naming scheme. A single, well-understood endpoint is easier to reason about and deploy.

**No `$expand`.** OData's `$expand` traverses entity relationships and can produce deeply nested responses with unpredictable size. It was left out to keep responses bounded and the query builder simple. Related entities can be fetched with separate tool calls.

**No caching.** Response caching would improve throughput but introduces cache invalidation complexity and stale-data risk. It is noted as a production addition below.

**Three Northwind tools.** Products and categories represent the most universally useful slice of the Northwind dataset. Additional entity sets (Suppliers, Orders, Customers) follow the same pattern and can be added by copying an existing tool file and wiring it into `server.ts`.

---

## Production considerations

The following would be needed before running this against a real enterprise OData service:

**Authentication.** Enterprise OData services typically require OAuth 2.0 client-credentials tokens. The `createODataClient` factory already accepts an injectable `fetchFn`, so an auth-aware fetch wrapper (one that attaches a Bearer token and handles token refresh) can be dropped in without touching the rest of the code.

**Rate limiting.** A token-bucket or sliding-window rate limiter in the `request` function would prevent the server from overwhelming upstream services when an agent makes many calls in rapid succession.

**Response caching.** A short-lived TTL cache (e.g. 30–60 seconds for reference data like categories) would reduce round-trips and improve perceived latency for repeated calls.

**Structured observability.** `console.error` is sufficient for local use but doesn't give you query timing, error rates, or upstream latency in production. Replacing it with a structured logger (e.g. `pino`) and emitting spans via OpenTelemetry would make the server observable in a real deployment.

**Streamable HTTP transport.** The server currently uses `StdioServerTransport`, which works for single-client, local deployments (Claude Desktop, MCP Inspector). For remote or multi-client deployments, the `StreamableHTTPServerTransport` from the MCP SDK supports concurrent sessions over HTTP and is the transport of choice for hosted environments.
