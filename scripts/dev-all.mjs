#!/usr/bin/env node
// Launches all 3 WrenchWeb sites concurrently via official serve_site.mjs on 3 distinct
// local hostnames so browser cookies/LLM keys never leak across partner origins.

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVE_SCRIPT = path.resolve(ROOT, "../agentic-web/skills/agentify-website/scripts/serve_site.mjs");

const SERVERS = [
  {
    name: "diag",
    dir: path.join(ROOT, "sites/diag"),
    args: ["--port", "8081", "--open-as", "127.0.0.1"],
    url: "http://127.0.0.1:8081/",
  },
  {
    name: "spares",
    dir: path.join(ROOT, "sites/spares"),
    args: ["--port", "8082", "--open-as", "localhost"],
    url: "http://localhost:8082/",
  },
  {
    name: "tools",
    dir: path.join(ROOT, "sites/tools"),
    args: ["--host", "::1", "--port", "8083"],
    url: "http://[::1]:8083/",
  },
];

const children = [];

console.log("Starting WrenchWeb 3-origin federated dev servers:");
for (const srv of SERVERS) {
  console.log(`  [${srv.name}] ${srv.url}`);
  const child = spawn(process.execPath, [SERVE_SCRIPT, srv.dir, ...srv.args], {
    stdio: "inherit",
  });
  children.push(child);
}

function shutdown() {
  for (const child of children) {
    if (!child.killed) child.kill("SIGTERM");
  }
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
