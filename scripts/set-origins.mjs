#!/usr/bin/env node
// Switches all 3 WrenchWeb sites between local 3-hostname dev origins and production
// Cloudflare Pages URLs, updating manifests, HOCON, bridge allowlists, partner links,
// and _headers, then automatically rebuilding all 3 networks with build_network.mjs.

import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BUILD_SCRIPT = path.resolve(ROOT, "../agentic-web/skills/agentify-website/scripts/build_network.mjs");

const LOCAL_ORIGINS = {
  diag: "http://127.0.0.1:8081",
  spares: "http://localhost:8082",
  tools: "http://[::1]:8083",
};

function parseArgs(argv) {
  const out = { mode: "local", diag: "", spares: "", tools: "" };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mode") out.mode = argv[++i];
    else if (arg === "--diag") out.diag = argv[++i];
    else if (arg === "--spares") out.spares = argv[++i];
    else if (arg === "--tools") out.tools = argv[++i];
  }
  return out;
}

function normalizeOrigin(raw, name) {
  if (!raw) throw new Error(`Missing --${name} URL for prod mode.`);
  const url = new URL(raw);
  return url.origin;
}

function buildDiagHeaders(sparesOrigin, toolsOrigin) {
  const csp = `default-src 'self'; script-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https://api.otari.ai https://eu.api.otari.ai https://otari.ai https://generativelanguage.googleapis.com https://openrouter.ai https://api.openai.com ${sparesOrigin} ${toolsOrigin}; frame-src 'self' ${sparesOrigin} ${toolsOrigin};`;
  return `# Cloudflare Pages headers for WrenchWeb Diagnostics (Origin 1)
/agent-manifest.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/wrenchweb_diag.network.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/agent-mcp.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/links.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/.well-known/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/bridge/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/runtime/sandbox-worker.js
  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'

/runtime/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/
  Content-Security-Policy: ${csp}

/index.html
  Content-Security-Policy: ${csp}
`;
}

function buildPartnerHeaders(title, networkName, diagOrigin) {
  const csp = `default-src 'self'; script-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https://api.otari.ai https://eu.api.otari.ai https://otari.ai https://generativelanguage.googleapis.com https://openrouter.ai https://api.openai.com; frame-src 'self';`;
  return `# Cloudflare Pages headers for ${title}
/agent-manifest.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/${networkName}.network.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/agent-mcp.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/links.json
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/.well-known/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/bridge/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type
  Content-Security-Policy: frame-ancestors 'self' ${diagOrigin};

/runtime/sandbox-worker.js
  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'

/runtime/*
  Access-Control-Allow-Origin: *
  Access-Control-Allow-Methods: GET, OPTIONS
  Access-Control-Allow-Headers: Content-Type

/
  Content-Security-Policy: ${csp}

/index.html
  Content-Security-Policy: ${csp}
`;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const origins =
    opts.mode === "prod"
      ? {
          diag: normalizeOrigin(opts.diag, "diag"),
          spares: normalizeOrigin(opts.spares, "spares"),
          tools: normalizeOrigin(opts.tools, "tools"),
        }
      : LOCAL_ORIGINS;

  console.log(`Configuring WrenchWeb origins (${opts.mode}):`);
  console.log(`  diag:   ${origins.diag}`);
  console.log(`  spares: ${origins.spares}`);
  console.log(`  tools:  ${origins.tools}`);

  // 1. Update sites/diag/agent-manifest.json
  const diagManifestPath = path.join(ROOT, "sites/diag/agent-manifest.json");
  const diagManifest = JSON.parse(await readFile(diagManifestPath, "utf8"));
  diagManifest.allowed_peers = [origins.spares, origins.tools];
  await writeFile(diagManifestPath, `${JSON.stringify(diagManifest, null, 2)}\n`, "utf8");

  // 2. Update sites/diag/wrenchweb_diag.hocon (link_labels + tools partner URLs)
  const diagHoconPath = path.join(ROOT, "sites/diag/wrenchweb_diag.hocon");
  let diagHocon = await readFile(diagHoconPath, "utf8");
  diagHocon = diagHocon
    .replace(/https?:\/\/[^"\s]+\/wrenchweb_spares/g, `${origins.spares}/wrenchweb_spares`)
    .replace(/https?:\/\/[^"\s]+\/wrenchweb_tools/g, `${origins.tools}/wrenchweb_tools`);
  await writeFile(diagHoconPath, diagHocon, "utf8");

  // 3. Update partner links in HTML files
  const diagHtmlPath = path.join(ROOT, "sites/diag/index.html");
  let diagHtml = await readFile(diagHtmlPath, "utf8");
  diagHtml = diagHtml
    .replace(/(id="partner-link-spares"[^>]*href=")[^"]+(")/, `$1${origins.spares}/$2`)
    .replace(/(id="partner-link-tools"[^>]*href=")[^"]+(")/, `$1${origins.tools}/$2`);
  await writeFile(diagHtmlPath, diagHtml, "utf8");

  for (const site of ["spares", "tools"]) {
    const htmlPath = path.join(ROOT, `sites/${site}/index.html`);
    let html = await readFile(htmlPath, "utf8");
    html = html.replace(/(id="link-back-diag"[^>]*href=")[^"]+(")/, `$1${origins.diag}/$2`);
    await writeFile(htmlPath, html, "utf8");

    const bridgePath = path.join(ROOT, `sites/${site}/bridge/bridge-actions.js`);
    let bridgeJs = await readFile(bridgePath, "utf8");
    bridgeJs = bridgeJs.replace(
      /static CALLERS = \[\s*[\s\S]*?\s*\];/,
      `static CALLERS = [\n    "${origins.diag}",\n  ];`,
    );
    await writeFile(bridgePath, bridgeJs, "utf8");
  }

  // 4. Update _headers files
  await writeFile(path.join(ROOT, "sites/diag/_headers"), buildDiagHeaders(origins.spares, origins.tools), "utf8");
  await writeFile(
    path.join(ROOT, "sites/spares/_headers"),
    buildPartnerHeaders("SparesDepot (Origin 2)", "wrenchweb_spares", origins.diag),
    "utf8",
  );
  await writeFile(
    path.join(ROOT, "sites/tools/_headers"),
    buildPartnerHeaders("ToolCoop (Origin 3)", "wrenchweb_tools", origins.diag),
    "utf8",
  );

  // 5. Rebuild all 3 networks with official build_network.mjs
  const targets = [
    ["sites/diag/wrenchweb_diag.hocon", "sites/diag/agent-manifest.json"],
    ["sites/spares/wrenchweb_spares.hocon", "sites/spares/agent-manifest.json"],
    ["sites/tools/wrenchweb_tools.hocon", "sites/tools/agent-manifest.json"],
  ];

  for (const [hocon, manifest] of targets) {
    console.log(`\nBuilding ${hocon}...`);
    execFileSync(process.execPath, [BUILD_SCRIPT, path.join(ROOT, hocon), "--manifest", path.join(ROOT, manifest)], {
      stdio: "inherit",
    });
  }

  console.log("\nAll 3 WrenchWeb origins updated and networks rebuilt cleanly.");
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
