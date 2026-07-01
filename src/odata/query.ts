export type QueryParams = {
  filter?: {
    field: string;
    op: "eq" | "ne" | "gt" | "lt" | "ge" | "le" | "contains";
    value: string | number;
  };
  select?: readonly string[];
  orderBy?: { field: string; direction: "asc" | "desc" };
  top?: number;
  skip?: number;
};

function escapeODataString(value: string): string {
  return value.replace(/'/g, "''");
}

function formatValue(value: string | number): string {
  return typeof value === "number" ? String(value) : `'${escapeODataString(value)}'`;
}

function buildFilter(filter: NonNullable<QueryParams["filter"]>): string {
  const { field, op, value } = filter;
  if (op === "contains") {
    return `contains(${field},${formatValue(value)})`;
  }
  return `${field} ${op} ${formatValue(value)}`;
}

export function buildQuery(params: QueryParams): string {
  const parts: string[] = [];

  if (params.filter !== undefined) {
    parts.push(`$filter=${buildFilter(params.filter)}`);
  }
  if (params.select !== undefined && params.select.length > 0) {
    parts.push(`$select=${params.select.join(",")}`);
  }
  if (params.orderBy !== undefined) {
    parts.push(`$orderby=${params.orderBy.field} ${params.orderBy.direction}`);
  }
  if (params.top !== undefined) {
    parts.push(`$top=${params.top}`);
  }
  if (params.skip !== undefined) {
    parts.push(`$skip=${params.skip}`);
  }

  return parts.join("&");
}
