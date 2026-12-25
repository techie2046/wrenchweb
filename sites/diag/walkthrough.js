// UI-Only 15s Guided Walkthrough Preview (No API Key Needed)
// Strictly separate from wrenchweb_diag.hocon, agent-manifest.json, and site-actions.js.
import { App } from "./script.js";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWalkthrough() {
  const banner = document.getElementById("walkthrough-banner");
  const stepText = document.getElementById("walkthrough-step-text");
  const payloadEl = document.getElementById("walkthrough-payload");
  const runBtn = document.getElementById("btn-walkthrough");
  if (!banner || !stepText || !runBtn) return;

  runBtn.disabled = true;
  banner.hidden = false;
  if (payloadEl) payloadEl.hidden = true;

  try {
    // Step 1: Select Washer & Highlight Drain Pump via real App.page + agentic-dom-bridge
    stepText.textContent = "Step 1/4: Selecting Front-Load Washer (washer-fl-220) and diagnosing E20 (Drain Pump)...";
    const beforeSelect = App.page.captureSnapshot();
    App.page.selectAppliance("washer-fl-220");
    App.page.bridge.recordTransition({
      action: "select_appliance",
      effect: "write",
      targetSelector: "#schematic-panel",
      before: beforeSelect,
      after: App.page.captureSnapshot(),
      restore: (snap) => App.page.restoreSnapshot(snap),
    });
    await wait(1200);

    const beforeHighlight = App.page.captureSnapshot();
    App.page.highlightSvgPart("part-drain-pump");
    App.page.bridge.recordTransition({
      action: "highlight_svg_part",
      effect: "write",
      targetSelector: "#part-drain-pump",
      before: beforeHighlight,
      after: App.page.captureSnapshot(),
      restore: (snap) => App.page.restoreSnapshot(snap),
    });
    await wait(2400);

    // Step 2: Cross-Origin Consent Handoff Preview -> SparesDepot
    const sparesUrl = document.getElementById("partner-link-spares")?.href || "http://localhost:8082/";
    stepText.textContent = "Step 2/4: Cross-origin handoff preview to SparesDepot (non-personal technical spec only) -> adding compatible $28 pump to Repair BOM...";
    if (payloadEl) {
      payloadEl.hidden = false;
      payloadEl.textContent = JSON.stringify(
        {
          protocol: "nsdeploy-link/v1",
          targetOrigin: new URL(sparesUrl).origin,
          consentCardRequest: "Find OEM and compatible replacements for 220V 30W bayonet drain pump (part-drain-pump).",
          personalDataSent: false,
          matchedPart: {
            sku: "SP-DP-220-CMP",
            name: "Compatible 220V 30W Bayonet Drain Pump",
            priceUsd: 28,
            oemPriceUsd: 64,
            savingsUsd: 36,
          },
        },
        null,
        2,
      );
    }
    const beforeBom = App.page.captureSnapshot();
    App.page.addToRepairBom({
      sku: "SP-DP-220-CMP",
      name: "Compatible 220V 30W Bayonet Drain Pump",
      sourceSite: "SparesDepot",
      priceUsd: 28,
      qty: 1,
    });
    App.page.bridge.spotlight("#bom-panel", {
      label: "website_add_to_repair_bom",
      effect: "write",
      detail: "SP-DP-220-CMP ($28.00)",
    });
    App.page.bridge.recordTransition({
      action: "add_to_repair_bom",
      effect: "write",
      targetSelector: "#bom-panel",
      before: beforeBom,
      after: App.page.captureSnapshot(),
      restore: (snap) => App.page.restoreSnapshot(snap),
    });
    await wait(2600);

    // Step 3: Cross-Origin ToolCoop Lookup Preview
    const toolsUrl = document.getElementById("partner-link-tools")?.href || "http://[::1]:8083/";
    stepText.textContent = "Step 3/4: Cross-origin ToolCoop lookup preview for Torx T20 + Digital Multimeter & Saturday Repair Cafe bench...";
    if (payloadEl) {
      payloadEl.textContent = JSON.stringify(
        {
          protocol: "nsdeploy-link/v1",
          targetOrigin: new URL(toolsUrl).origin,
          consentCardRequest: "Check Saturday availability for Torx T20 driver, digital multimeter, and Appliance Repair Cafe bench.",
          personalDataSent: false,
          resultPreview: {
            toolsAvailable: ["TL-TORX-SET ($0 deposit)", "TL-DMM-600 ($0 deposit)"],
            repairCafeSlot: "Saturday AM — Appliances (3 open benches)",
          },
        },
        null,
        2,
      );
    }
    App.page.bridge.spotlight("#partner-link-tools", {
      label: "partner:wrenchweb_tools",
      effect: "read",
      detail: "Torx T20 + Multimeter available",
    });
    await wait(2400);

    // Step 4: Spotlight Undo Last Agent Action button
    stepText.textContent = "Step 4/4: Done! Click 'Undo Last Agent Action' in the Agent Action Inspector below to test instant AI-safety rollback, or enter an API key in AI model settings to run live.";
    App.page.bridge.spotlight("#adb-undo-btn", {
      label: "AI-Safety Rollback Ready",
      effect: "write",
      detail: "Click Undo / Redo",
    });
  } finally {
    runBtn.disabled = false;
  }
}

document.getElementById("btn-walkthrough")?.addEventListener("click", () => {
  void runWalkthrough();
});

document.getElementById("btn-walkthrough-close")?.addEventListener("click", () => {
  const banner = document.getElementById("walkthrough-banner");
  if (banner) banner.hidden = true;
});
