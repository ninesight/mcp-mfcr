#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { logEvent } from "./observability/logger.js";
import { sanitizeText } from "./output/sanitize.js";
import { createServer } from "./server.js";

/**
 * Stdio vstupní bod. Používáme jen moderní MCP revizi 2026-07-28;
 * starší initialize handshake je odmítnutý, takže nevzniká kompatibilní
 * legacy povrch. Stdout je vyhrazený JSON-RPC, logy jdou na stderr.
 */
const handle = serveStdio(() => createServer(), {
  legacy: "reject",
  onerror: (error) => {
    logEvent({
      event: "transport_error",
      error_name: error.name,
      message: sanitizeText(error.message, 500).text
    });
  }
});

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  logEvent({ event: "shutdown", signal });
  try {
    await handle.close();
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    logEvent({
      event: "shutdown_error",
      error_name: failure.name,
      message: sanitizeText(failure.message, 500).text
    });
    process.exitCode = 1;
  } finally {
    process.exit(process.exitCode ?? 0);
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
