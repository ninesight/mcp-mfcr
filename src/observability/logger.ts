import { sanitizeText } from "../output/sanitize.js";

/** Strukturovaný log pouze na stderr. Nikdy nezapisuje na stdout (stdio MCP). */
export function logEvent(event: Record<string, unknown>): void {
  try {
    process.stderr.write(`${JSON.stringify({ ...event, ts: new Date().toISOString() })}\n`);
  } catch {
    // Logování nesmí shodit obsluhu nástroje.
  }
}

/** Adaptér pro diagnostiku oficiálního SDK; stdout musí zůstat čistý. */
export const sdkLogger = {
  debug(..._args: unknown[]): void {
    // Debug diagnostiku SDK v produkci nezapisujeme.
  },
  warn(...args: unknown[]): void {
    const raw = args.map((arg) => (arg instanceof Error ? arg.message : String(arg))).join(" ");
    logEvent({
      level: "warn",
      component: "mcp-sdk",
      message: sanitizeText(raw, 500).text
    });
  }
};
