#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { logEvent } from "./observability/logger.js";
import { createServer } from "./server.js";

/**
 * Stdio vstupní bod. Používáme jen moderní MCP revizi 2026-07-28;
 * starší initialize handshake je odmítnutý, takže nevzniká kompatibilní
 * legacy povrch. Stdout je vyhrazený JSON-RPC, logy jdou na stderr.
 */
const handle = serveStdio(() => createServer(), {
  legacy: "reject",
  onerror: (error) => {
    logEvent({ event: "transport_error", message: error.message });
  }
});

let closing = false;
async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  logEvent({ event: "shutdown", signal });
  try {
    await handle.close();
  } finally {
    process.exit(0);
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
