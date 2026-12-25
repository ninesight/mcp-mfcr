import { serveStdio } from "@modelcontextprotocol/server/stdio";

import { createServer } from "../../src/server.js";

/**
 * Testovací stdio server s injektovaným fake MF klientem.
 * Produkční binárka tento soubor neobsahuje.
 */
const fakeClient = {
  async query(compiled: { selectedFields: string[]; requestedLimit: number }) {
    const sample: Record<string, string | number | boolean | null> = {
      cislo_smlouvy: "000000001",
      castka: 1250.5,
      predmet: "Smlouva\u202E s skrytým znakem"
    };
    const count = Math.min(compiled.requestedLimit + 1, 3);
    const rows = Array.from({ length: count }, (_, index) => {
      const row: Record<string, string | number | boolean | null> = {};
      for (const field of compiled.selectedFields) {
        const value = sample[field] ?? null;
        row[field] = typeof value === "string" ? `${value} ${index + 1}` : value;
      }
      return row;
    });
    return { rows, total: 5 };
  }
};

const handle = serveStdio(() => createServer({ client: fakeClient }), {
  legacy: "reject",
  onerror: (error) => {
    process.stderr.write(
      `${JSON.stringify({ event: "fake_server_error", message: error.message })}\n`
    );
  }
});

let closing = false;
async function shutdown(): Promise<void> {
  if (closing) return;
  closing = true;
  await handle.close().catch(() => {});
  process.exit(0);
}
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
