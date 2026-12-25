import { MfError } from "../errors.js";
import type { CompiledQuery } from "../query/compile.js";
import { VERSION } from "../version.js";
import { RateLimiter } from "./rate-limiter.js";

export const MF_API_BASE_URL = "https://data.mf.gov.cz/api/v1/";

export type Primitive = string | number | boolean | null;
export type MfRow = Record<string, Primitive>;

export interface MfQueryResult {
  rows: MfRow[];
  total: number | null;
}

export interface MfClientOptions {
  /** Jen pro testy: v produkci je výchozí hodnota fixní konstanta. */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  maxResponseBytes?: number;
  maxRetries?: number;
  retryBaseMs?: number;
  totalTimeoutMs?: number;
  delay?: (ms: number) => Promise<void>;
  random?: () => number;
  now?: () => number;
  limiter?: RateLimiter;
  version?: string;
}

type AttemptOutcome =
  | { kind: "ok"; response: Response; body: Uint8Array }
  | { kind: "retry"; status: number; retryAfterMs: number | null };

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

function defaultDelay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function isRetryableStatus(status: number): boolean {
  return RETRYABLE_STATUS.has(status);
}

function parseRetryAfter(value: string | null): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.min(5000, Math.max(0, Number(trimmed) * 1000));
  }
  const date = Date.parse(trimmed);
  if (Number.isFinite(date)) return Math.min(5000, Math.max(0, date - Date.now()));
  return null;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
}

function parseTotal(contentRange: string | null): number | null {
  if (!contentRange) return null;
  const match = /\/(\d+)$/.exec(contentRange.trim());
  if (!match?.[1]) return null;
  const total = Number(match[1]);
  return Number.isSafeInteger(total) && total >= 0 ? total : null;
}

async function discardBody(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // Tělo už je zrušené; chybu při úklidu nepředáváme modelu.
  }
}

async function readLimited(response: Response, maxBytes: number): Promise<Uint8Array> {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        throw new MfError("RESPONSE_TOO_LARGE", "Odpověď upstreamu překročila bezpečnostní limit.");
      }
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

function isPrimitive(value: unknown): value is Primitive {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

/**
 * Hardened klient pro jediné veřejné API. Nepřijímá URL od uživatele,
 * nepovoluje redirecty, omezuje velikost a validuje tvar odpovědi.
 */
export class MfClient {
  readonly #baseUrl: URL;
  readonly #basePath: string;
  readonly #fetch: typeof fetch;
  readonly #timeoutMs: number;
  readonly #maxResponseBytes: number;
  readonly #maxRetries: number;
  readonly #retryBaseMs: number;
  readonly #totalTimeoutMs: number;
  readonly #delay: (ms: number) => Promise<void>;
  readonly #random: () => number;
  readonly #now: () => number;
  readonly #limiter: RateLimiter;
  readonly #version: string;

  constructor(options: MfClientOptions = {}) {
    this.#baseUrl = new URL(options.baseUrl ?? MF_API_BASE_URL);
    const isSecure = this.#baseUrl.protocol === "https:";
    const isLoopback =
      this.#baseUrl.protocol === "http:" && LOOPBACK_HOSTS.has(this.#baseUrl.hostname);
    if (!isSecure && !isLoopback) {
      throw new Error("MF_API baseUrl musí používat HTTPS (HTTP jen pro loopback v testech).");
    }
    if (this.#baseUrl.username || this.#baseUrl.password) {
      throw new Error("MF_API baseUrl nesmí obsahovat přihlašovací údaje.");
    }
    this.#basePath = this.#baseUrl.pathname.endsWith("/")
      ? this.#baseUrl.pathname
      : `${this.#baseUrl.pathname}/`;
    this.#fetch = options.fetchImpl ?? globalThis.fetch;
    this.#timeoutMs = options.timeoutMs ?? 10_000;
    this.#maxResponseBytes = options.maxResponseBytes ?? 2 * 1024 * 1024;
    this.#maxRetries = Math.max(0, Math.floor(options.maxRetries ?? 2));
    this.#retryBaseMs = Math.max(0, options.retryBaseMs ?? 200);
    this.#totalTimeoutMs = Math.max(1, options.totalTimeoutMs ?? 20_000);
    this.#delay = options.delay ?? defaultDelay;
    this.#random = options.random ?? Math.random;
    this.#now = options.now ?? Date.now;
    this.#limiter =
      options.limiter ??
      new RateLimiter({ requestsPerSecond: 5, maxConcurrent: 2, delay: this.#delay });
    this.#version = options.version ?? VERSION;
  }

  /** Sestaví URL jen z fixního základu a validované cesty datasetu. */
  #buildUrl(compiled: CompiledQuery): URL {
    if (!/^\/[a-z_]+$/.test(compiled.path)) {
      throw new MfError("INVALID_INPUT", "Neplatná cesta datasetu.");
    }
    const url = new URL(this.#baseUrl.origin);
    url.pathname = `${this.#basePath}${compiled.path.slice(1)}`;
    for (const [name, value] of compiled.params) {
      url.searchParams.append(name, value);
    }
    if (url.origin !== this.#baseUrl.origin || !url.pathname.startsWith(this.#basePath)) {
      throw new MfError("INVALID_INPUT", "Výsledná URL opustila povolený origin.");
    }
    return url;
  }

  async query(compiled: CompiledQuery): Promise<MfQueryResult> {
    const url = this.#buildUrl(compiled);
    const startedAt = this.#now();
    for (let attempt = 0; attempt <= this.#maxRetries; attempt += 1) {
      let outcome: AttemptOutcome;
      try {
        outcome = await this.#limiter.schedule(() => this.#request(url, compiled));
      } catch (error) {
        throw this.#mapTransportError(error);
      }

      if (outcome.kind === "ok") {
        return this.#parseResponse(outcome.response, outcome.body, compiled);
      }

      if (attempt >= this.#maxRetries) {
        throw new MfError(
          outcome.status === 429 ? "UPSTREAM_RATE_LIMITED" : "UPSTREAM_ERROR",
          outcome.status === 429
            ? "Upstream API je přetížené. Zkus požadavek později."
            : `Upstream API je dočasně nedostupné (HTTP ${outcome.status}).`
        );
      }

      const backoff = Math.min(
        5000,
        this.#retryBaseMs * 2 ** attempt + Math.floor(this.#random() * 100)
      );
      const wait = outcome.retryAfterMs ?? backoff;
      if (this.#now() - startedAt + wait > this.#totalTimeoutMs) {
        throw new MfError("UPSTREAM_TIMEOUT", "Celkový časový limit upstream API vypršel.");
      }
      try {
        await this.#delay(wait);
      } catch (error) {
        throw this.#mapTransportError(error);
      }
    }

    throw new MfError("UPSTREAM_ERROR", "Upstream API neodpovědělo.");
  }

  async #request(url: URL, compiled: CompiledQuery): Promise<AttemptOutcome> {
    const headers = new Headers({
      Accept: "application/json",
      "User-Agent": `mcp-mfcr/${this.#version}`
    });
    for (const [name, value] of Object.entries(compiled.headers)) {
      headers.set(name, value);
    }

    let response: Response;
    try {
      response = await this.#fetch(url, {
        method: "GET",
        headers,
        redirect: "error",
        signal: AbortSignal.timeout(this.#timeoutMs)
      });
    } catch (error) {
      if (isAbortError(error)) {
        throw new MfError(
          "UPSTREAM_TIMEOUT",
          "Upstream API odpovídalo příliš dlouho.",
          undefined,
          error
        );
      }
      throw new MfError("UPSTREAM_ERROR", "Nepodařilo se spojit s upstream API.", undefined, error);
    }

    if (isRetryableStatus(response.status)) {
      const retryAfterMs = parseRetryAfter(response.headers.get("retry-after"));
      await discardBody(response);
      return { kind: "retry", status: response.status, retryAfterMs };
    }

    if (response.status !== 200 && response.status !== 206) {
      await discardBody(response);
      throw new MfError("UPSTREAM_ERROR", `Upstream API odmítlo dotaz (HTTP ${response.status}).`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().startsWith("application/json")) {
      await discardBody(response);
      throw new MfError("UPSTREAM_INVALID_RESPONSE", "Upstream nevrátil JSON.");
    }

    const declaredSize = Number(response.headers.get("content-length"));
    if (Number.isFinite(declaredSize) && declaredSize > this.#maxResponseBytes) {
      await discardBody(response);
      throw new MfError("RESPONSE_TOO_LARGE", "Odpověď upstreamu překročila bezpečnostní limit.");
    }

    const body = await readLimited(response, this.#maxResponseBytes);
    return { kind: "ok", response, body };
  }

  #parseResponse(response: Response, body: Uint8Array, compiled: CompiledQuery): MfQueryResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(new TextDecoder().decode(body));
    } catch {
      throw new MfError("UPSTREAM_INVALID_RESPONSE", "Upstream vrátil neplatný JSON.");
    }

    if (!Array.isArray(parsed) || parsed.length > compiled.requestedLimit + 1) {
      throw new MfError("UPSTREAM_INVALID_RESPONSE", "Upstream vrátil neočekávaný počet řádků.");
    }

    const allowed = new Set(compiled.selectedFields);
    const rows: MfRow[] = [];
    for (const row of parsed) {
      if (typeof row !== "object" || row === null || Array.isArray(row)) {
        throw new MfError("UPSTREAM_INVALID_RESPONSE", "Upstream vrátil neočekávaný tvar řádku.");
      }
      for (const field of compiled.selectedFields) {
        if (!Object.hasOwn(row, field)) {
          throw new MfError(
            "UPSTREAM_INVALID_RESPONSE",
            "Upstream nevrátil všechna vybraná pole řádku."
          );
        }
      }
      const clean: MfRow = {};
      for (const [key, value] of Object.entries(row)) {
        if (!allowed.has(key) || !isPrimitive(value)) {
          throw new MfError(
            "UPSTREAM_INVALID_RESPONSE",
            "Upstream vrátil nepovolené pole nebo hodnotu."
          );
        }
        clean[key] = value;
      }
      rows.push(clean);
    }

    let total: number | null = null;
    if (compiled.includeTotal) {
      total = parseTotal(response.headers.get("content-range"));
      if (total === null) {
        throw new MfError(
          "UPSTREAM_INVALID_RESPONSE",
          "Upstream neposkytl přesný počet řádků, i když byl vyžádán."
        );
      }
    }
    return { rows, total };
  }

  #mapTransportError(error: unknown): MfError {
    if (error instanceof MfError) return error;
    if (isAbortError(error)) {
      return new MfError(
        "UPSTREAM_TIMEOUT",
        "Upstream API odpovídalo příliš dlouho.",
        undefined,
        error
      );
    }
    return new MfError(
      "UPSTREAM_ERROR",
      "Nepodařilo se dokončit požadavek na upstream API.",
      undefined,
      error
    );
  }
}
