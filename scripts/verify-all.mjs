#!/usr/bin/env node
// Full automated verification gate for WrenchWeb:
// 1. build_network.mjs --check on all 3 sites
// 2. Unit & action tests (agentic-dom-bridge + all 3 sites)
// 3. Live 3-origin server startup + check_partner.mjs + Stage 1 conformance check_site.mjs

import { execFileSync, spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AGENTIC_WEB = path.resolve(ROOT, "../agentic-web");
const BUILD_SCRIPT = path.join(AGENTIC_WEB, "skills/agentify-website/scripts/build_network.mjs");
const SERVE_SCRIPT = path.join(AGENTIC_WEB, "skills/agentify-website/scripts/serve_site.mjs");
const PARTNER_SCRIPT = path.join(AGENTIC_WEB, "skills/agentify-website/scripts/check_partner.mjs");
const CHECK_SITE_SCRIPT = path.join(AGENTIC_WEB, "conformance/check_site.mjs");

function runStep(title, args) {
  console.log(`\n=== ${title} ===`);
  execFileSync(process.execPath, args, { stdio: "inherit", cwd: ROOT });
}

async function waitForUrl(url, timeoutMs = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function main() {
  // 1. Build & lint check
  runStep("Build & Lint: diag", [BUILD_SCRIPT, "sites/diag/wrenchweb_diag.hocon", "--manifest", "sites/diag/agent-manifest.json", "--check"]);
  runStep("Build & Lint: spares", [BUILD_SCRIPT, "sites/spares/wrenchweb_spares.hocon", "--manifest", "sites/spares/agent-manifest.json", "--check"]);
  runStep("Build & Lint: tools", [BUILD_SCRIPT, "sites/tools/wrenchweb_tools.hocon", "--manifest", "sites/tools/agent-manifest.json", "--check"]);

  // 2. Unit & Action Tests
  runStep("Unit & Action Tests", [
    "--test",
    "packages/agentic-dom-bridge/tests/dom-bridge.test.mjs",
    "sites/diag/tests/agentified.test.mjs",
    "sites/spares/tests/agentified.test.mjs",
    "sites/tools/tests/agentified.test.mjs",
  ]);

  // 3. Start all 3 local servers on distinct hostnames
  const servers = [
    spawn(process.execPath, [SERVE_SCRIPT, path.join(ROOT, "sites/diag"), "--port", "8081", "--open-as", "127.0.0.1"], { stdio: "ignore" }),
    spawn(process.execPath, [SERVE_SCRIPT, path.join(ROOT, "sites/spares"), "--port", "8082", "--open-as", "localhost"], { stdio: "ignore" }),
    spawn(process.execPath, [SERVE_SCRIPT, path.join(ROOT, "sites/tools"), "--host", "::1", "--port", "8083"], { stdio: "ignore" }),
  ];

  const cleanup = () => {
    for (const srv of servers) {
      if (!srv.killed) srv.kill("SIGTERM");
    }
  };
  process.on("exit", cleanup);
  process.on("SIGINT", () => { cleanup(); process.exit(130); });

  try {
    await Promise.all([
      waitForUrl("http://127.0.0.1:8081/agent-manifest.json"),
      waitForUrl("http://localhost:8082/agent-manifest.json"),
      waitForUrl("http://[::1]:8083/agent-manifest.json"),
    ]);

    // 4. Partner inspector checks
    runStep("Partner Check: SparesDepot", [PARTNER_SCRIPT, "http://localhost:8082/wrenchweb_spares", "--origin", "http://127.0.0.1:8081"]);
    runStep("Partner Check: ToolCoop", [PARTNER_SCRIPT, "http://[::1]:8083/wrenchweb_tools", "--origin", "http://127.0.0.1:8081"]);

    // 5. Stage 1 Conformance Check on all 3 origins
    runStep("Stage 1 Conformance: diag (http://127.0.0.1:8081/)", [CHECK_SITE_SCRIPT, "http://127.0.0.1:8081/", "--local-site"]);
    runStep("Stage 1 Conformance: spares (http://localhost:8082/)", [CHECK_SITE_SCRIPT, "http://localhost:8082/", "--local-site"]);
    runStep("Stage 1 Conformance: tools (http://[::1]:8083/)", [CHECK_SITE_SCRIPT, "http://[::1]:8083/", "--local-site"]);

    console.log("\nALL VERIFICATION GATES PASSED!");
  } finally {
    cleanup();
  }
}

main().catch((err) => {
  console.error("\nVerification failed:", err.message || err);
  process.exit(1);
});
