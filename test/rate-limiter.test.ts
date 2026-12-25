import { describe, expect, it } from "vitest";

import { RateLimiter } from "../src/mf/rate-limiter.js";

describe("RateLimiter", () => {
  it("udrží maximální konkurenci a pořadí", async () => {
    const limiter = new RateLimiter({
      requestsPerSecond: 1000,
      maxConcurrent: 2,
      now: () => 0,
      delay: async () => {}
    });
    let active = 0;
    let peak = 0;
    const run = () =>
      limiter.schedule(async () => {
        active += 1;
        peak = Math.max(peak, active);
        await new Promise((resolve) => setTimeout(resolve, 10));
        active -= 1;
        return "ok";
      });
    const results = await Promise.all([run(), run(), run(), run()]);
    expect(results).toEqual(["ok", "ok", "ok", "ok"]);
    expect(peak).toBeLessThanOrEqual(2);
  });

  it("stresově nepřekročí konkurenci při předávání slotu", async () => {
    const limiter = new RateLimiter({
      requestsPerSecond: 1000,
      maxConcurrent: 1,
      now: () => 0,
      delay: async () => {}
    });
    let active = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 30 }, () =>
        limiter.schedule(async () => {
          active += 1;
          peak = Math.max(peak, active);
          await Promise.resolve();
          active -= 1;
        })
      )
    );
    expect(peak).toBe(1);
  });

  it("rozestupy mezi starty drží rychlost", async () => {
    let now = 0;
    const waits: number[] = [];
    const limiter = new RateLimiter({
      requestsPerSecond: 10,
      maxConcurrent: 10,
      now: () => now,
      delay: async (ms) => {
        waits.push(ms);
        now += ms;
      }
    });
    const starts: number[] = [];
    for (let index = 0; index < 3; index += 1) {
      await limiter.schedule(async () => {
        starts.push(now);
      });
    }
    expect(starts).toEqual([0, 100, 200]);
    expect(waits).toEqual([100, 100]);
  });
});
