export type ODataError =
  | { kind: "not_found"; message: string }
  | { kind: "upstream_error"; message: string }
  | { kind: "timeout"; message: string }
  | { kind: "invalid_response"; message: string };

export function mapError(status: number, _body: unknown): ODataError {
  if (status === 404) {
    return { kind: "not_found", message: "The requested resource was not found." };
  }
  if (status === 401 || status === 403) {
    return { kind: "upstream_error", message: "Access to the OData service was denied." };
  }
  if (status >= 500) {
    return { kind: "upstream_error", message: "The OData service encountered an internal error." };
  }
  return {
    kind: "upstream_error",
    message: `The OData service returned an unexpected HTTP ${status} response.`,
  };
}

export function timeoutError(): ODataError {
  return { kind: "timeout", message: "The request to the OData service timed out." };
}

export function invalidResponseError(): ODataError {
  return {
    kind: "invalid_response",
    message: "The OData service returned a response in an unrecognised format.",
  };
}
