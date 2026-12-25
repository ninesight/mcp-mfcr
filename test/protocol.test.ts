import { resolve } from "node:path";

import { Client } from "@modelcontextprotocol/client";
import {
  StdioClientTransport,
  type StdioServerParameters
} from "@modelcontextprotocol/client/stdio";
import { afterEach, describe, expect, it } from "vitest";

import { VERSION } from "../src/version.js";

const PROJECT_ROOT = resolve(import.meta.dirname, "..");

interface OpenClient {
  client: Client;
  stderr: () => string;
  close: () => Promise<void>;
}

const openClients: OpenClient[] = [];

async function openClient(params: StdioServerParameters, pinned = true): Promise<OpenClient> {
  const client = new Client(
    { name: "protocol-test", version: "1.0.0" },
    pinned
      ? { versionNegotiation: { mode: { pin: "2026-07-28" } } }
      : { versionNegotiation: { mode: "legacy" } }
  );
  const transport = new StdioClientTransport({
    ...params,
    cwd: PROJECT_ROOT,
    env: { PATH: process.env.PATH ?? "" },
    stderr: "pipe"
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk: Buffer) => {
    stderr += chunk.toString();
  });
  await client.connect(transport);
  const handle: OpenClient = {
    client,
    stderr: () => stderr,
    close: async () => {
      await client.close().catch(() => {});
    }
  };
  openClients.push(handle);
  return handle;
}

function productionServer(): StdioServerParameters {
  return {
    command: process.execPath,
    args: ["dist/index.js"]
  };
}

function fakeServer(): StdioServerParameters {
  return {
    command: process.execPath,
    args: ["--import", "tsx", "test/fixtures/fake-mf-server.ts"]
  };
}

afterEach(async () => {
  await Promise.all(openClients.splice(0).map((handle) => handle.close()));
});

describe("MCP protokol 2026-07-28 přes stdio", () => {
  it("binárka nabídne přesně tři read-only nástroje a moderní metadata", async () => {
    const { client } = await openClient(productionServer());
    const discovered = await client.discover();
    expect(discovered.supportedVersions).toContain("2026-07-28");
    expect(discovered.capabilities.tools).toMatchObject({ listChanged: false });
    expect(discovered.capabilities.resources).toMatchObject({
      subscribe: false,
      listChanged: false
    });
    expect(
      (discovered._meta as Record<string, { name: string; version: string }> | undefined)?.[
        "io.modelcontextprotocol/serverInfo"
      ]
    ).toMatchObject({ name: "mcp-mfcr", version: VERSION });
    expect(discovered.instructions).toContain("read-only");

    const result = await client.listTools();
    expect(result.tools.map((tool) => tool.name)).toEqual([
      "list_mf_datasets",
      "describe_mf_dataset",
      "query_mf_dataset"
    ]);
    expect((result as { ttlMs?: number }).ttlMs).toBeGreaterThan(0);
    expect((result as { cacheScope?: string }).cacheScope).toBe("public");
    for (const tool of result.tools) {
      expect(tool.annotations).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: true
      });
      expect(tool.inputSchema).toMatchObject({ type: "object" });
    }
  });

  it("list a describe fungují bez sítě a vracejí strukturovaný obsah", async () => {
    const { client } = await openClient(productionServer());

    const listed = await client.callTool({ name: "list_mf_datasets", arguments: {} });
    expect(listed.isError).not.toBe(true);
    const listData = listed.structuredContent as { datasets: unknown[]; api_version: string };
    expect(listData.api_version).toBe("12.2.3");
    expect(listData.datasets).toHaveLength(6);
    const text = listed.content[0]?.type === "text" ? listed.content[0].text : "";
    expect(JSON.parse(text)).toEqual(listed.structuredContent);

    const described = await client.callTool({
      name: "describe_mf_dataset",
      arguments: { dataset: "smlouva" }
    });
    expect(described.isError).not.toBe(true);
    const describeData = described.structuredContent as {
      fields: unknown[];
      policy: { tier: string };
    };
    expect(describeData.policy.tier).toBe("medium");
    expect(describeData.fields.length).toBeGreaterThan(5);
  });

  it("čte statický OpenAPI resource a nevede síťové volání", async () => {
    const { client } = await openClient(productionServer());
    const resources = await client.listResources();
    expect(resources.resources.map((resource) => resource.uri)).toContain("mfcr://openapi");
    const resource = await client.readResource({ uri: "mfcr://openapi" });
    const first = resource.contents[0];
    expect(first?.mimeType).toBe("application/openapi+json");
    expect(first && "text" in first ? first.text : "").toContain('"swagger":"2.0"');
  });

  it("neznámý nástroj je protocol error, ne tool error", async () => {
    const { client } = await openClient(productionServer());
    await expect(client.callTool({ name: "neexistuje", arguments: {} })).rejects.toMatchObject({
      code: -32602
    });
  });

  it("odmítne starý legacy initialize handshake", async () => {
    await expect(openClient(productionServer(), false)).rejects.toThrow();
  });
});

describe("query_mf_dataset přes skutečný stdio transport", () => {
  it("vrátí očištěná data, has_more z lookaheadu a česká upozornění", async () => {
    const { client, stderr } = await openClient(fakeServer());
    const result = await client.callTool({
      name: "query_mf_dataset",
      arguments: {
        dataset: "smlouva",
        fields: ["cislo_smlouvy", "castka", "predmet"],
        filters: [{ field: "castka", op: "gte", value: 10 }],
        limit: 2
      }
    });
    expect(result.isError).not.toBe(true);
    const data = result.structuredContent as {
      rows: Array<Record<string, unknown>>;
      returned: number;
      has_more: boolean;
      total: number;
      notices: string[];
    };
    expect(data.rows).toHaveLength(2);
    expect(data.returned).toBe(2);
    expect(data.has_more).toBe(true);
    expect(data.total).toBe(5);
    expect(data.rows[0]?.predmet).not.toContain("\u202E");
    expect(data.rows[0]?.predmet).toContain("\uFFFD");
    expect(data.notices.join(" ")).toContain("U+FFFD");
    expect(stderr()).toContain('"event":"tool_call"');
  });

  it("neplatné pole a politika limitu vracejí český tool error", async () => {
    const { client } = await openClient(fakeServer());
    const unknownField = await client.callTool({
      name: "query_mf_dataset",
      arguments: {
        dataset: "smlouva",
        filters: [{ field: "heslo", op: "eq", value: "x" }]
      }
    });
    expect(unknownField.isError).toBe(true);
    const unknownText =
      unknownField.content[0]?.type === "text" ? unknownField.content[0].text : "";
    const unknownPayload = JSON.parse(unknownText) as { error: { code: string; message: string } };
    expect(unknownPayload.error.code).toBe("UNKNOWN_FIELD");
    expect(unknownPayload.error.message).toContain("nemá pole");

    const tooLarge = await client.callTool({
      name: "query_mf_dataset",
      arguments: { dataset: "faktury", limit: 21 }
    });
    expect(tooLarge.isError).toBe(true);
    const largeText = tooLarge.content[0]?.type === "text" ? tooLarge.content[0].text : "";
    const largePayload = JSON.parse(largeText) as { error: { code: string } };
    expect(largePayload.error.code).toBe("POLICY_LIMIT");
  });

  it("odmítne neznámé klíče na vstupu nástroje", async () => {
    const { client } = await openClient(fakeServer());
    const result = await client.callTool({
      name: "query_mf_dataset",
      arguments: { dataset: "smlouva", raw: "eq.1" }
    });
    expect(result.isError).toBe(true);
  });
});
