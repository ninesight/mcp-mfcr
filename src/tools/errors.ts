import { MfError } from "../errors.js";

export interface ToolErrorPayload {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
}

/** Převede chybu na stabilní payload bez zásobníku a cizího textu. */
export function toolErrorPayload(error: unknown): ToolErrorPayload {
  if (error instanceof MfError) {
    return {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {})
      }
    };
  }
  return {
    error: {
      code: "INTERNAL_ERROR",
      message: "Interní chyba serveru. Zkus to později."
    }
  };
}

export function toolErrorResult(error: unknown): {
  content: Array<{ type: "text"; text: string }>;
  isError: true;
} {
  return {
    content: [{ type: "text", text: JSON.stringify(toolErrorPayload(error)) }],
    isError: true
  };
}
