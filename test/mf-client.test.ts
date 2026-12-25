import { describe, expect, it, vi } from "vitest";

import { MfError } from "../src/errors.js";
import { MfClient } from "../src/mf/client.js";
import { RateLimiter } from "../src/mf/rate-limiter.js";
import { compileQuery } from "../src/query/compile.js";

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { "content-type": "application/json", ...init.headers }
  });
}

function clientWith(
  fetchImpl: typeof fetch,
  extra: Partial<ConstructorParameters<typeof MfClient>[0]> = {}
) {
  return new MfClient({
    fetchImpl,
    delay: async () => {},
    random: () => 0,
    retryBaseMs: 10,
    limiter: new RateLimiter({
      requestsPerSecond: 1000,
      maxConcurrent: 2,
      now: () => 0,
      delay: async () => {}
    }),
    ...extra
  });
}

const simpleQuery = compileQuery({
  dataset: "smlouva",
  fields: ["cislo_smlouvy", "castka"],
  filters: [{ field: "cislo_smlouvy", op: "eq", value: "000000001" }],
  limit: 2,
  include_total: true
});

describe("MF HTTP klient", () => {
  it("volá pevný origin, GET, bez redirectů a s explicitními parametry", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      jsonResponse([{ cislo_smlouvy: "000000001", castka: 10 }], {
        status: 206,
        headers: { "content-type": "application/json", "content-range": "0-0/1" }
      })
    );
    const client = clientWith(fetchMock);
    const result = await client.query(simpleQuery);

    expect(result.rows).toEqual([{ cislo_smlouvy: "000000001", castka: 10 }]);
    expect(result.total).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    const parsed = new URL(String(url));
    expect(parsed.origin).toBe("https://data.mf.gov.cz");
    expect(parsed.pathname).toBe("/api/v1/smlouva");
    expect(parsed.searchParams.get("select")).toBe("cislo_smlouvy,castka");
    expect(parsed.searchParams.get("cislo_smlouvy")).toBe("eq.000000001");
    expect(init?.method).toBe("GET");
    expect(init?.redirect).toBe("error");
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init?.headers).get("prefer")).toBe("count=exact");
    expect(new Headers(init?.headers).get("accept")).toBe("application/json");
  });

  it("odmítne nevybrané klíče a ne-primitivní hodnoty v odpovědi", async () => {
    const extra = clientWith(async () =>
      jsonResponse([{ cislo_smlouvy: "1", castka: 1, tajne: "x" }])
    );
    await expect(extra.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });

    const nested = clientWith(async () => jsonResponse([{ cislo_smlouvy: "1", castka: { x: 1 } }]));
    await expect(nested.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });

    const notArray = clientWith(async () => jsonResponse({ error: "x" }));
    await expect(notArray.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });
  });

  it("odmítne špatný content-type a příliš velkou odpověď", async () => {
    const wrongType = clientWith(
      async () => new Response("[]", { status: 200, headers: { "content-type": "text/html" } })
    );
    await expect(wrongType.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });

    const tooLargeHeader = clientWith(
      async () =>
        new Response("[]", {
          status: 200,
          headers: { "content-type": "application/json", "content-length": "9999999" }
        })
    );
    await expect(tooLargeHeader.query(simpleQuery)).rejects.toMatchObject({
      code: "RESPONSE_TOO_LARGE"
    });
  });

  it("zopakuje 429 podle Retry-After a 503 s omezeným backoffem", async () => {
    const delays: number[] = [];
    let calls = 0;
    const fetchMock = vi.fn<typeof fetch>(async () => {
      calls += 1;
      if (calls === 1) {
        return new Response("limit", { status: 429, headers: { "retry-after": "1" } });
      }
      if (calls === 2) return new Response("down", { status: 503 });
      return jsonResponse([{ cislo_smlouvy: "000000001", castka: 1 }], {
        headers: { "content-range": "0-0/1" }
      });
    });
    const client = clientWith(fetchMock, {
      delay: async (ms) => {
        delays.push(ms);
      }
    });
    const result = await client.query(simpleQuery);
    expect(result.rows).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(delays).toEqual([1000, 20]);
  });

  it("neopakuje 500 a neunese tělo chyby do zprávy", async () => {
    const fetchMock = vi.fn<typeof fetch>(
      async () => new Response("TAJNE-TELO-UPSTREAMU", { status: 500 })
    );
    const client = clientWith(fetchMock);
    await expect(client.query(simpleQuery)).rejects.toSatisfy((error: unknown) => {
      if (!(error instanceof MfError)) return false;
      expect(error.code).toBe("UPSTREAM_ERROR");
      expect(error.message).not.toContain("TAJNE-TELO-UPSTREAMU");
      return true;
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("po vyčerpání opakování 429 skončí UPSTREAM_RATE_LIMITED", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("limit", { status: 429 }));
    const client = clientWith(fetchMock, { maxRetries: 2 });
    await expect(client.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_RATE_LIMITED"
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("namapuje timeout na UPSTREAM_TIMEOUT", async () => {
    const fetchMock = vi.fn<typeof fetch>(async (_url, init) => {
      return await new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("timeout", "TimeoutError"))
        );
      });
    });
    const client = clientWith(fetchMock, { timeoutMs: 20 });
    await expect(client.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_TIMEOUT"
    });
  });

  it("vyžaduje přesný počet, když si o něj klient řekl, a úplné řádky", async () => {
    const noTotal = clientWith(async () =>
      jsonResponse([{ cislo_smlouvy: "000000001", castka: 1 }])
    );
    await expect(noTotal.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });

    const missingField = clientWith(async () =>
      jsonResponse([{ cislo_smlouvy: "000000001" }], {
        status: 206,
        headers: { "content-type": "application/json", "content-range": "0-0/1" }
      })
    );
    await expect(missingField.query(simpleQuery)).rejects.toMatchObject({
      code: "UPSTREAM_INVALID_RESPONSE"
    });
  });

  it("neplatný Retry-After nepoužije nulový delay a chyba delay nezůstane syrová", async () => {
    const delays: number[] = [];
    let calls = 0;
    const retryAfter = clientWith(
      async () => {
        calls += 1;
        if (calls === 1) {
          return new Response("limit", { status: 429, headers: { "retry-after": "   " } });
        }
        return jsonResponse([{ cislo_smlouvy: "000000001", castka: 1 }], {
          headers: { "content-range": "0-0/1" }
        });
      },
      {
        delay: async (ms) => {
          delays.push(ms);
        }
      }
    );
    await retryAfter.query(simpleQuery);
    expect(delays).toEqual([10]);

    const badDelay = clientWith(async () => new Response("down", { status: 503 }), {
      delay: async () => {
        throw new Error("TAJNA-CHYBA-TIMERU");
      }
    });
    await expect(badDelay.query(simpleQuery)).rejects.toSatisfy((error: unknown) => {
      return (
        error instanceof MfError &&
        error.code === "UPSTREAM_ERROR" &&
        !error.message.includes("TAJNA-CHYBA-TIMERU") &&
        error.cause instanceof Error
      );
    });
  });

  it("odmítne path mimo katalogovou podobu", async () => {
    const client = clientWith(async () => jsonResponse([]));
    await expect(
      client.query({ ...simpleQuery, path: "http://evil.example/steal" })
    ).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });
});
