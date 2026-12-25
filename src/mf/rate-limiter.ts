export interface RateLimiterOptions {
  requestsPerSecond?: number;
  maxConcurrent?: number;
  now?: () => number;
  delay?: (ms: number) => Promise<void>;
}

const defaultDelay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Jednoduchý lokální token/queue limiter. Chrání upstream před zahlcením
 * a omezuje počet současně běžících požadavků.
 */
export class RateLimiter {
  readonly #intervalMs: number;
  readonly #maxConcurrent: number;
  readonly #now: () => number;
  readonly #delay: (ms: number) => Promise<void>;

  #active = 0;
  #waiters: Array<() => void> = [];
  #nextStart = 0;
  #rateChain: Promise<void> = Promise.resolve();

  constructor(options: RateLimiterOptions = {}) {
    const requestsPerSecond = options.requestsPerSecond ?? 5;
    if (!(requestsPerSecond > 0)) throw new RangeError("requestsPerSecond musí být kladné.");
    this.#intervalMs = 1000 / requestsPerSecond;
    this.#maxConcurrent = Math.max(1, Math.floor(options.maxConcurrent ?? 2));
    this.#now = options.now ?? Date.now;
    this.#delay = options.delay ?? defaultDelay;
  }

  async schedule<T>(fn: () => Promise<T>): Promise<T> {
    await this.#acquireConcurrency();
    try {
      await this.#acquireRate();
      return await fn();
    } finally {
      this.#releaseConcurrency();
    }
  }

  async #acquireConcurrency(): Promise<void> {
    if (this.#active < this.#maxConcurrent) {
      this.#active += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.#waiters.push(resolve);
    });
    // Slot byl předán přímo release(); nesmíme ho započítat znovu.
  }

  #releaseConcurrency(): void {
    const next = this.#waiters.shift();
    if (next) {
      // Přímé předání slotu bez dočasného snížení active brání mezidobí,
      // kdy by se vešel další nový volající.
      next();
      return;
    }
    this.#active -= 1;
  }

  async #acquireRate(): Promise<void> {
    const previous = this.#rateChain;
    let release!: () => void;
    this.#rateChain = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      const current = this.#now();
      const wait = Math.max(0, this.#nextStart - current);
      if (wait > 0) await this.#delay(wait);
      this.#nextStart = this.#now() + this.#intervalMs;
    } finally {
      release();
    }
  }
}
