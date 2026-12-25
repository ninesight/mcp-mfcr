import { InMemoryTransport } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { Client } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it } from "vitest";

import { logEvent, sdkLogger } from "../src/observability/logger.js";
import { createServer } from "../src/server.js";

const closes: Array<() => Promise<void>> = [];

afterEach(async () => {
  await Promise.all(closes.splice(0).map((close) => close().catch(() => {})));
});

async function connect(
  client: Client,
  queryImpl?: (compiled: { selectedFields: string[] }) => Promise<{
    rows: Array<Record<string, string | number | boolean | null>>;
    total: number | null;
  }>
): Promise<void> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const handle = serveStdio(
    () =>
      createServer({
        client: {
          async query(compiled) {
            if (queryImpl) return await queryImpl(compiled);
            const row: Record<string, string | number | boolean | null> = {};
            for (const field of compiled.selectedFields) {
              row[field] = field === "castka" ? 42 : field === "cislo_smlouvy" ? "1" : null;
            }
            return { rows: [row], total: 1 };
          }
        }
      }),
    { transport: serverTransport, legacy: "reject" }
  );
  closes.push(async () => {
    await client.close();
    await handle.close();
  });
  await client.connect(clientTransport);
}

function modernClient(): Client {
  return new Client(
    { name: "in-process", version: "1.0.0" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } }
  );
}

describe("server in-process", () => {
  it("obslouží všechny tři nástroje, resource a chybovou cestu", async () => {
    const client = modernClient();
    await connect(client);

    const listed = await client.callTool({ name: "list_mf_datasets", arguments: {} });
    expect(listed.isError).not.toBe(true);

    const described = await client.callTool({
      name: "describe_mf_dataset",
      arguments: { dataset: "smlouva" }
    });
    expect(described.isError).not.toBe(true);

    const queried = await client.callTool({
      name: "query_mf_dataset",
      arguments: {
        dataset: "smlouva",
        fields: ["cislo_smlouvy", "castka"],
        limit: 1
      }
    });
    expect(queried.isError).not.toBe(true);
    const data = queried.structuredContent as { rows: Array<{ castka: number }> };
    expect(data.rows[0]?.castka).toBe(42);

    const resources = await client.listResources();
    expect(resources.resources.length).toBe(1);
    const resource = await client.readResource({ uri: "mfcr://openapi" });
    expect(resource.contents[0]?.mimeType).toBe("application/openapi+json");

    const invalid = await client.callTool({
      name: "query_mf_dataset",
      arguments: { dataset: "faktury", limit: 21 }
    });
    expect(invalid.isError).toBe(true);
  });

  it("interní chyba se zaloguje na stderr, ale model dostane jen INTERNAL_ERROR", async () => {
    const writes: string[] = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = ((chunk: string | Uint8Array): boolean => {
      writes.push(String(chunk));
      return true;
    }) as typeof process.stderr.write;
    try {
      const client = modernClient();
      await connect(client, async () => {
        throw new Error("TAJNY-INTERNI-DETAIL");
      });
      const result = await client.callTool({
        name: "query_mf_dataset",
        arguments: { dataset: "smlouva", limit: 1 }
      });
      expect(result.isError).toBe(true);
      expect(JSON.stringify(result)).not.toContain("TAJNY-INTERNI-DETAIL");
    } finally {
      process.stderr.write = original;
    }
    const logs = writes.join("");
    expect(logs).toContain("TAJNY-INTERNI-DETAIL");
    expect(logs).toContain('"error_name":"Error"');
  });

  it("logger píše jen na stderr a nespadne", () => {
    const writes: string[] = [];
    const spy = (chunk: string | Uint8Array): boolean => {
      writes.push(String(chunk));
      return true;
    };
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = spy as typeof process.stderr.write;
    try {
      logEvent({ event: "test", value: 1 });
      sdkLogger.warn("varování", new Error("detail"));
      sdkLogger.debug("skryté");
    } finally {
      process.stderr.write = original;
    }
    expect(writes).toHaveLength(2);
    expect(writes.join("")).toContain('"event":"test"');
    expect(writes.join("")).toContain('"component":"mcp-sdk"');
    expect(writes.join("")).not.toContain("skryté");
  });
});
