import { createServer, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it } from "vitest";

import { MfClient } from "../src/mf/client.js";
import { RateLimiter } from "../src/mf/rate-limiter.js";
import { compileQuery } from "../src/query/compile.js";

const servers: Server[] = [];

async function start(handler: (response: ServerResponse) => void): Promise<string> {
  const server = createServer((_request, response) => handler(response));
  servers.push(server);
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}/api/v1/`;
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.closeAllConnections();
          server.close(() => resolve());
        })
    )
  );
});

const query = compileQuery({
  dataset: "smlouva",
  fields: ["cislo_smlouvy"],
  filters: [{ field: "cislo_smlouvy", op: "eq", value: "1" }],
  limit: 1
});

function client(baseUrl: string, extra: Partial<ConstructorParameters<typeof MfClient>[0]> = {}) {
  return new MfClient({
    baseUrl,
    delay: async () => {},
    limiter: new RateLimiter({
      requestsPerSecond: 1000,
      now: () => 0,
      delay: async () => {}
    }),
    ...extra
  });
}

describe("MF klient proti lokálnímu HTTP serveru", () => {
  it("odmítne redirect a neopustí povolený origin", async () => {
    const baseUrl = await start((response) => {
      response.writeHead(302, { Location: "https://evil.example/steal" });
      response.end();
    });
    await expect(client(baseUrl).query(query)).rejects.toMatchObject({ code: "UPSTREAM_ERROR" });
  });

  it("zastaví streamovanou odpověď nad byte limit i bez content-length", async () => {
    const baseUrl = await start((response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.write("[");
      response.write("a".repeat(500));
      response.end("]");
    });
    await expect(client(baseUrl, { maxResponseBytes: 100 }).query(query)).rejects.toMatchObject({
      code: "RESPONSE_TOO_LARGE"
    });
  });

  it("vrátí UPSTREAM_TIMEOUT po překročení limitu", async () => {
    const baseUrl = await start((response) => {
      setTimeout(() => {
        response.writeHead(200, { "content-type": "application/json" });
        response.end("[]");
      }, 200);
    });
    await expect(client(baseUrl, { timeoutMs: 20 }).query(query)).rejects.toMatchObject({
      code: "UPSTREAM_TIMEOUT"
    });
  });

  it("timeout při čtení těla klasifikuje jako UPSTREAM_TIMEOUT", async () => {
    const baseUrl = await start((response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.write("[");
      setTimeout(() => response.end("]"), 200);
    });
    await expect(client(baseUrl, { timeoutMs: 20 }).query(query)).rejects.toMatchObject({
      code: "UPSTREAM_TIMEOUT"
    });
  });

  it("odmítne neplatný JSON", async () => {
    const baseUrl = await start((response) => {
      response.writeHead(200, { "content-type": "application/json" });
      response.end("tohle neni json");
    });
    await expect(client(baseUrl).query(query)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });
  });
});

describe("bezpečná konfigurace klienta", () => {
  it("odmítne nešifrovaný vzdálený origin a credentials v URL", () => {
    expect(() => new MfClient({ baseUrl: "http://example.com/api/v1/" })).toThrow();
    expect(() => new MfClient({ baseUrl: "https://user:pass@example.com/api/v1/" })).toThrow();
  });

  it("síťovou chybu fetch namapuje bez úniku textu", async () => {
    const instance = client("https://data.mf.gov.cz/api/v1/", {
      fetchImpl: async () => {
        throw new TypeError("TAJNA-SITOVA-CHYBA");
      }
    });
    await expect(instance.query(query)).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof Error &&
        "code" in error &&
        (error as { code: string }).code === "UPSTREAM_ERROR" &&
        !error.message.includes("TAJNA-SITOVA-CHYBA")
      );
    });
  });
});
