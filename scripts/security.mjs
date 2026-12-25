import { spawnSync } from "node:child_process";

const checks = [
  {
    name: "npm audit (high+)",
    command: "npm",
    args: ["audit", "--audit-level=high"]
  },
  {
    name: "gitleaks (directory scan)",
    command: "gitleaks",
    args: ["detect", "--source", ".", "--no-git", "--redact", "--no-banner"]
  },
  {
    name: "trivy (vuln, secret, misconfig)",
    command: "trivy",
    args: [
      "fs",
      "--scanners",
      "vuln,secret,misconfig",
      "--severity",
      "HIGH,CRITICAL",
      "--exit-code",
      "1",
      "--skip-dirs",
      "node_modules",
      "--skip-dirs",
      "coverage",
      "--skip-dirs",
      "dist",
      "--skip-dirs",
      ".git",
      "."
    ]
  }
];

let failed = 0;
for (const check of checks) {
  console.log(`\n== ${check.name} ==`);
  const result = spawnSync(check.command, check.args, {
    stdio: "inherit",
    shell: false
  });
  if (result.error) {
    console.error(`Nelze spustit ${check.command}: ${result.error.message}`);
    failed += 1;
  } else if (result.status !== 0) {
    console.error(`Kontrola selhala: ${check.name} (exit ${result.status})`);
    failed += 1;
  }
}

if (failed > 0) {
  console.error(`\nBezpečnostní kontrola selhala: ${failed} z ${checks.length}.`);
  process.exit(1);
}
console.log("\nVšechny bezpečnostní kontroly prošly.");
