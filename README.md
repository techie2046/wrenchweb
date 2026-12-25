# WrenchWeb + `agentic-dom-bridge`

A 3-origin federated **Right-to-Repair Open Agentic Web** application paired with **`agentic-dom-bridge`**, a standalone MIT-licensed zero-dependency ES module for visual DOM/SVG spotlighting, live audit trails, and AI-safety Undo/Redo rollback.

## Architecture (3 Federated Origins)

| Origin | Directory | Network | Role |
| --- | --- | --- | --- |
| **Origin 1** | `sites/diag/` | `wrenchweb_diag` | **WrenchWeb Diagnostics Workbench** — Interactive Washer & Espresso SVG schematics, fault code diagnostics, multimeter logger, local Repair BOM, Repair Packet export, and consent-gated partner handoffs to SparesDepot & ToolCoop. |
| **Origin 2** | `sites/spares/` | `wrenchweb_spares` | **SparesDepot Indie Parts Catalog** — 14 OEM & compatible replacement parts with savings calculations, quote basket, counter pickup hold, and read-only partner bridge shared with `diag`. |
| **Origin 3** | `sites/tools/` | `wrenchweb_tools` | **ToolCoop Neighborhood Tool Library & Repair Cafe** — 8 borrowable repair tools ($0 member deposit), 4 weekend Repair Cafe volunteer benches, reservation drafting, and read-only partner bridge shared with `diag`. |

## Reusable Community Library: `packages/agentic-dom-bridge`

Zero-dependency ES module (`src/agentic-dom-bridge.js` + `src/agentic-dom-bridge.css`) that wraps any Open Agentic Web `site-actions.js` handler with:
- Effect-coded animated DOM & inline `<svg>` spotlighting (`teal` read, `amber` write, `coral` irreversible)
- Automatic pre-state snapshots & 1-click **Undo / Redo** rollback for `write` actions
- Collapsible **Agent Action Inspector & Undo Bar**

## Local Development (3 Distinct Hostnames)

```bash
# Configure local origins & rebuild all 3 networks
npm run set-origins:local

# Serve all 3 origins concurrently (127.0.0.1:8081, localhost:8082, [::1]:8083)
npm run dev

# Run unit tests + build checks + partner checks + Stage 1 conformance
npm run check
```

> **Note:** Your chat messages and page data are sent to the LLM provider you choose in **⚙ AI model settings** (supports Connect with Otari, Google Gemini, OpenRouter, and OpenAI BYOK). When trying a key locally, delete the saved setup in **Advanced settings** and close the tab when done.

## $0 Cloudflare Pages Deployment

1. Push this repo to GitHub.
2. Create 3 Cloudflare Pages projects (no build command needed):
   - `wrenchweb-diag` -> Root/Output directory: `sites/diag`
   - `wrenchweb-spares` -> Root/Output directory: `sites/spares`
   - `wrenchweb-tools` -> Root/Output directory: `sites/tools`
3. Switch all origins to your production `*.pages.dev` URLs and rebuild:
   ```bash
   node scripts/set-origins.mjs --mode prod \
     --diag https://wrenchweb-diag.pages.dev \
     --spares https://wrenchweb-spares.pages.dev \
     --tools https://wrenchweb-tools.pages.dev
   git add -A && git commit -m "Configure production Cloudflare Pages origins" && git push
   ```
4. Verify live Stage 1 conformance against all 3 production URLs:
   ```bash
   node ../agentic-web/conformance/check_site.mjs https://wrenchweb-diag.pages.dev/
   node ../agentic-web/conformance/check_site.mjs https://wrenchweb-spares.pages.dev/
   node ../agentic-web/conformance/check_site.mjs https://wrenchweb-tools.pages.dev/
   ```
