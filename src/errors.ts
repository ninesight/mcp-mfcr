export type MfErrorCode =
  | "INVALID_INPUT"
  | "POLICY_LIMIT"
  | "UNKNOWN_DATASET"
  | "UNKNOWN_FIELD"
  | "UNSUPPORTED_OPERATOR"
  | "INVALID_VALUE"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_RATE_LIMITED"
  | "UPSTREAM_ERROR"
  | "UPSTREAM_INVALID_RESPONSE"
  | "RESPONSE_TOO_LARGE";

/**
 * Chyba s stabilním kódem. Text je určený pro model/uživatele,
 * detaily nikdy neobsahují tělo odpovědi upstreamu ani zásobník.
 */
export class MfError extends Error {
  readonly code: MfErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(
    code: MfErrorCode,
    message: string,
    details?: Record<string, unknown>,
    cause?: unknown
  ) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "MfError";
    this.code = code;
    this.details = details;
  }
}
