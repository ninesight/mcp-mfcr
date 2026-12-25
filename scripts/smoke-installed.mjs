import { resolve } from "node:path";

import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const target = process.argv[2];
if (!target) {
  console.error("Použití: node scripts/smoke-installed.mjs <cesta k dist/index.js>");
  process.exit(1);
}

const client = new Client(
  { name: "package-smoke", version: "1.0.0" },
  { versionNegotiation: { mode: { pin: "2026-07-28" } } }
);
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [resolve(target)],
  cwd: process.cwd(),
  env: { PATH: process.env.PATH ?? "" },
  stderr: "pipe"
});
let stderr = "";
transport.stderr?.on("data", (chunk) => {
  stderr += chunk.toString();
});

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  const names = tools.map((tool) => tool.name);
  if (names.join(",") !== "list_mf_datasets,describe_mf_dataset,query_mf_dataset") {
    throw new Error(`Neočekávané nástroje: ${names.join(",")}`);
  }

  const listed = await client.callTool({ name: "list_mf_datasets", arguments: {} });
  if (listed.isError) throw new Error("list_mf_datasets vrátil chybu");
  const data = listed.structuredContent;
  if (!data || !Array.isArray(data.datasets) || data.datasets.length !== 6) {
    throw new Error("list_mf_datasets nevrátil šest datasetů");
  }

  const described = await client.callTool({
    name: "describe_mf_dataset",
    arguments: { dataset: "faktury" }
  });
  if (described.isError) throw new Error("describe_mf_dataset vrátil chybu");

  console.log("Package smoke OK: 3 nástroje, 6 datasetů, moderní MCP 2026-07-28.");
} catch (error) {
  if (stderr.trim()) console.error(stderr.trim());
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await client.close().catch(() => {});
}
