// WrenchWeb Diagnostics Workbench — Single Source of Truth (App.page)
import { createDomBridge } from "./vendor/agentic-dom-bridge.js";

const STORAGE_BOM_KEY = "wrenchweb_diag_bom_v1";
const STORAGE_THEME_KEY = "wrenchweb_diag_theme_v1";

export const APPLIANCES = {
  "washer-fl-220": {
    id: "washer-fl-220",
    name: "Front-Load Washing Machine",
    model: "Washer-FL-220",
    parts: {
      "part-drain-pump": {
        id: "part-drain-pump",
        name: "Drain Pump Assembly",
        spec: "220V 30W bayonet drain pump",
        meterRangeText: "150–250 Ω coil resistance",
        meterMinOhm: 150,
        meterMaxOhm: 250,
        safety: "Unplug from 220V mains and drain standing water through the front emergency hose before removing the pump.",
        tools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
      },
      "part-inlet-valve": {
        id: "part-inlet-valve",
        name: "Dual Water Inlet Solenoid",
        spec: "220V dual-coil 90-degree water inlet valve",
        meterRangeText: "3.5–4.5 kΩ per coil",
        meterMinOhm: 3500,
        meterMaxOhm: 4500,
        safety: "Unplug power and shut off the cold water supply tap before disconnecting braided hoses.",
        tools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
      },
      "part-door-latch": {
        id: "part-door-latch",
        name: "PTC Door Lock Interlock",
        spec: "3-pin PTC thermal door lock switch 220V",
        meterRangeText: "600–1200 Ω PTC continuity",
        meterMinOhm: 600,
        meterMaxOhm: 1200,
        safety: "Disconnect mains power before releasing the outer door boot retaining spring.",
        tools: ["Torx T20 Driver", "Digital Multimeter"],
      },
      "part-heater-element": {
        id: "part-heater-element",
        name: "2000W Heating Element & NTC",
        spec: "2000W 220V immersion heater with 10kΩ NTC probe",
        meterRangeText: "24–32 Ω element, >2 MΩ insulation to ground",
        meterMinOhm: 24,
        meterMaxOhm: 32,
        safety: "Unplug mains power and verify zero voltage before touching heater spade terminals.",
        tools: ["Deep Metric Socket Set", "Digital Multimeter", "Insulation Continuity Tester"],
      },
      "part-drum-bearing": {
        id: "part-drum-bearing",
        name: "Rear Drum Bearing & Spider",
        spec: "6205/6206 sealed bearing kit with V-ring lip seal",
        meterRangeText: "Mechanical play / rumble inspection (no coil)",
        meterMinOhm: null,
        meterMaxOhm: null,
        safety: "Unplug appliance and brace tub before removing rear pulley belt and counterweight bolts.",
        tools: ["Deep Metric Socket Set", "Torx T20 Driver"],
      },
    },
    faultCodes: {
      E20: {
        code: "E20",
        summary: "Drain timeout / humming without draining",
        suspectPartId: "part-drain-pump",
        requiredPartSpec: "220V 30W bayonet drain pump",
        meterRange: "150–250 Ω coil resistance",
        safetyNote: "Unplug mains power and drain via the front emergency hose before removing the pump.",
        requiredTools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
        steps: [
          "Unplug the washer and drain standing water through the front emergency hose.",
          "Inspect the coin trap and impeller for coins or lint.",
          "Disconnect pump spade terminals and measure coil resistance (expect 150–250 Ω).",
        ],
      },
      E10: {
        code: "E10",
        summary: "Water fill timeout",
        suspectPartId: "part-inlet-valve",
        requiredPartSpec: "220V dual-coil 90-degree water inlet valve",
        meterRange: "3.5–4.5 kΩ per coil",
        safetyNote: "Unplug power and shut off the wall water tap before opening the top lid.",
        requiredTools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
        steps: [
          "Verify cold water tap is open and clean the mesh inlet screen.",
          "Remove top cover and unplug both solenoid connectors.",
          "Measure each solenoid coil resistance (expect 3.5–4.5 kΩ).",
        ],
      },
      E40: {
        code: "E40",
        summary: "Door lock failure",
        suspectPartId: "part-door-latch",
        requiredPartSpec: "3-pin PTC thermal door lock switch 220V",
        meterRange: "600–1200 Ω PTC continuity",
        safetyNote: "Unplug mains power before peeling back the door gasket to reach the latch.",
        requiredTools: ["Torx T20 Driver", "Digital Multimeter"],
        steps: [
          "Check door strike alignment and hinge sag.",
          "Remove the two Torx T20 screws securing the interlock.",
          "Test PTC heater pins for 600–1200 Ω resistance.",
        ],
      },
      E60: {
        code: "E60",
        summary: "Water heating fault",
        suspectPartId: "part-heater-element",
        requiredPartSpec: "2000W 220V immersion heater with 10kΩ NTC probe",
        meterRange: "24–32 Ω element, >2 MΩ insulation to ground",
        safetyNote: "Unplug mains power and verify zero voltage on heater terminals.",
        requiredTools: ["Deep Metric Socket Set", "Digital Multimeter", "Insulation Continuity Tester"],
        steps: [
          "Remove rear service panel and disconnect heater spade connectors.",
          "Measure resistance across element terminals (expect 24–32 Ω).",
          "Check insulation resistance from each terminal to chassis ground (must exceed 2 MΩ).",
        ],
      },
    },
  },
  "espresso-e61-compact": {
    id: "espresso-e61-compact",
    name: "Home Espresso Machine",
    model: "Espresso-E61-Compact",
    parts: {
      "part-vibration-pump": {
        id: "part-vibration-pump",
        name: "ULKA-style 48W Vibration Pump",
        spec: "48W 230V vibratory espresso pump with thermal cutout",
        meterRangeText: "100–250 Ω coil / <5 Ω thermal fuse continuity",
        meterMinOhm: 100,
        meterMaxOhm: 250,
        safety: "Unplug from 230V mains and allow boiler to cool completely before removing side panels.",
        tools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
      },
      "part-boiler-thermostat": {
        id: "part-boiler-thermostat",
        name: "Brew Thermostat 107°C",
        spec: "107°C M4 stud brew thermostat (normally closed)",
        meterRangeText: "< 1 Ω closed continuity at room temperature",
        meterMinOhm: 0,
        meterMaxOhm: 1,
        safety: "Unplug mains power and wait until boiler temperature is below 40°C.",
        tools: ["Deep Metric Socket Set", "Digital Multimeter"],
      },
      "part-solenoid-valve": {
        id: "part-solenoid-valve",
        name: "3-Way Brew Solenoid",
        spec: "230V 3-way brass brew solenoid valve",
        meterRangeText: "1.2–2.2 kΩ coil resistance",
        meterMinOhm: 1200,
        meterMaxOhm: 2200,
        safety: "Unplug power and depressurize boiler via steam wand before servicing valve.",
        tools: ["Torx T20 Driver", "Digital Multimeter", "Deep Metric Socket Set"],
      },
      "part-group-gasket": {
        id: "part-group-gasket",
        name: "58mm Silicone Grouphead Gasket",
        spec: "58mm x 8.5mm food-grade silicone grouphead gasket",
        meterRangeText: "Visual hardness / crack inspection (no coil)",
        meterMinOhm: null,
        meterMaxOhm: null,
        safety: "Turn off machine and let grouphead cool to avoid burns.",
        tools: ["Silicone Pick & Seal Kit"],
      },
      "part-steam-wand": {
        id: "part-steam-wand",
        name: "Steam Valve Seal",
        spec: "EPDM steam valve O-ring & seat kit",
        meterRangeText: "Visual wear / steam drip inspection (no coil)",
        meterMinOhm: null,
        meterMaxOhm: null,
        safety: "Turn off machine and open steam valve to vent all pressure before disassembly.",
        tools: ["Silicone Pick & Seal Kit", "Deep Metric Socket Set"],
      },
    },
    faultCodes: {
      "NO-PRESSURE": {
        code: "NO-PRESSURE",
        summary: "Pump buzzes, 0 bar brew pressure",
        suspectPartId: "part-vibration-pump",
        requiredPartSpec: "48W 230V vibratory espresso pump with thermal cutout",
        meterRange: "100–250 Ω coil / thermal fuse continuity",
        safetyNote: "Unplug from 230V mains and let boiler cool before opening the chassis.",
        requiredTools: ["Torx T20 Driver", "Digital Multimeter", "Spring Hose-Clamp Pliers"],
        steps: [
          "Prime the intake line and confirm reservoir filter is clear.",
          "Unplug power and test thermal fuse + pump coil resistance (100–250 Ω).",
          "Replace pump if coil is open or internal check valve ball is seized.",
        ],
      },
      "COLD-BREW": {
        code: "COLD-BREW",
        summary: "Power on, water stays lukewarm",
        suspectPartId: "part-boiler-thermostat",
        requiredPartSpec: "107°C M4 stud brew thermostat (normally closed)",
        meterRange: "< 1 Ω closed continuity at room temperature",
        safetyNote: "Unplug mains power before probing terminals atop the brass boiler.",
        requiredTools: ["Deep Metric Socket Set", "Digital Multimeter"],
        steps: [
          "Unplug machine and remove top cup-warmer tray.",
          "Disconnect spade lugs from the 107°C brew thermostat.",
          "Measure continuity at room temperature (should be < 1 Ω; open circuit confirms failure).",
        ],
      },
      "GROUP-LEAK": {
        code: "GROUP-LEAK",
        summary: "Water leaks around portafilter during extraction",
        suspectPartId: "part-group-gasket",
        requiredPartSpec: "58mm x 8.5mm food-grade silicone grouphead gasket",
        meterRange: "Visual hardness and crack check (58mm x 8.5mm)",
        safetyNote: "Let grouphead cool before prying out the hardened rubber seal.",
        requiredTools: ["Silicone Pick & Seal Kit"],
        steps: [
          "Remove dispersion screen and inspect grouphead rim for coffee grounds.",
          "Use a seal pick to extract the hardened gasket.",
          "Seat the new 58mm x 8.5mm silicone gasket with beveled edge facing up.",
        ],
      },
    },
  },
};

export const ALL_PART_IDS = Object.values(APPLIANCES).flatMap((a) => Object.keys(a.parts));
export const ALL_APPLIANCE_IDS = Object.keys(APPLIANCES);
export const ALL_FAULT_CODES = Object.values(APPLIANCES).flatMap((a) => Object.keys(a.faultCodes));

function toOhms(value, unit) {
  if (unit === "kohm") return value * 1000;
  if (unit === "mohm") return value * 1_000_000;
  return value;
}

function readStorage(key, fallback) {
  try {
    if (typeof localStorage === "undefined") return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or stub environments
  }
}

class DiagnosticsWorkbench {
  constructor() {
    this.bridge = createDomBridge({ maxHistory: 25, spotlightDurationMs: 2600 });
    this.activeApplianceId = "washer-fl-220";
    this.highlightedPartId = null;
    this.lastFaultCode = null;
    this.readings = [];
    this.bom = readStorage(STORAGE_BOM_KEY, []);
    this.exportedPackets = [];
    this.stateVersion = 0;
  }

  init() {
    const savedTheme = readStorage(STORAGE_THEME_KEY, "light");
    this.applyTheme(savedTheme);

    const inspectorRoot = document.getElementById("dom-bridge-inspector");
    if (inspectorRoot) {
      this.bridge.mountInspector(inspectorRoot);
    }

    this.bindEvents();
    this.render();
  }

  applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    if (document.documentElement && typeof document.documentElement.setAttribute === "function") {
      document.documentElement.setAttribute("data-theme", next);
    }
    const toggle = document.getElementById("btn-theme-toggle");
    if (toggle) {
      toggle.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
    }
    writeStorage(STORAGE_THEME_KEY, next);
  }

  bindEvents() {
    document.getElementById("btn-appliance-washer")?.addEventListener("click", () => {
      this.selectAppliance("washer-fl-220");
    });
    document.getElementById("btn-appliance-espresso")?.addEventListener("click", () => {
      this.selectAppliance("espresso-e61-compact");
    });
    document.getElementById("btn-theme-toggle")?.addEventListener("click", () => {
      const current = document.documentElement?.getAttribute?.("data-theme") === "dark" ? "dark" : "light";
      this.applyTheme(current === "dark" ? "light" : "dark");
    });
    document.getElementById("btn-lookup-fault")?.addEventListener("click", () => {
      const select = document.getElementById("fault-code-select");
      const code = select?.value;
      if (!code) return;
      const res = this.lookupErrorCode(this.activeApplianceId, code);
      if (res.ok && res.suspectPartId) {
        this.highlightSvgPart(res.suspectPartId);
      }
    });

    for (const partId of ALL_PART_IDS) {
      const el = document.getElementById(partId);
      if (!el) continue;
      el.addEventListener("click", () => {
        this.highlightSvgPart(partId);
      });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          this.highlightSvgPart(partId);
        }
      });
    }

    document.getElementById("multimeter-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const valEl = document.getElementById("meter-value");
      const unitEl = document.getElementById("meter-unit");
      const targetPart = this.highlightedPartId || Object.keys(APPLIANCES[this.activeApplianceId].parts)[0];
      const res = this.logMultimeterReading({
        partId: targetPart,
        value: Number(valEl?.value),
        unit: unitEl?.value || "ohm",
      });
      const fb = document.getElementById("meter-feedback");
      if (fb) {
        fb.textContent = res.ok
          ? `Logged ${res.reading.value} ${res.reading.unit} on ${res.reading.partName}: ${res.reading.verdict} (${res.reading.detail})`
          : res.reason;
      }
      if (res.ok && valEl) {
        valEl.value = "";
      }
    });

    document.getElementById("bom-manual-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const sku = document.getElementById("bom-sku")?.value?.trim() || "";
      const name = document.getElementById("bom-name")?.value?.trim() || "";
      const priceUsd = Number(document.getElementById("bom-price")?.value);
      const qty = Number(document.getElementById("bom-qty")?.value || 1);
      const res = this.addToRepairBom({ sku, name, sourceSite: "Manual Workbench Entry", priceUsd, qty });
      const fb = document.getElementById("bom-feedback");
      if (fb) {
        fb.textContent = res.ok ? `Added ${sku} to Repair BOM.` : res.reason;
      }
      if (res.ok) {
        const skuEl = document.getElementById("bom-sku");
        const nameEl = document.getElementById("bom-name");
        const priceEl = document.getElementById("bom-price");
        if (skuEl) skuEl.value = "";
        if (nameEl) nameEl.value = "";
        if (priceEl) priceEl.value = "";
      }
    });

    document.getElementById("btn-export-packet")?.addEventListener("click", () => {
      const res = this.exportRepairPacket({
        technicianLabel: "Workbench Visitor",
        expectedVersion: this.stateVersion,
      });
      const fb = document.getElementById("bom-feedback");
      if (fb) {
        fb.textContent = res.ok ? `Repair Packet ${res.packetId} generated below.` : res.reason;
      }
    });

    document.getElementById("btn-print-packet")?.addEventListener("click", () => {
      if (typeof window !== "undefined" && typeof window.print === "function") {
        window.print();
      }
    });
  }

  captureSnapshot() {
    return {
      activeApplianceId: this.activeApplianceId,
      highlightedPartId: this.highlightedPartId,
      lastFaultCode: this.lastFaultCode,
      readings: this.readings.map((r) => ({ ...r })),
      bom: this.bom.map((b) => ({ ...b })),
      stateVersion: this.stateVersion,
    };
  }

  restoreSnapshot(snap) {
    if (!snap) return;
    this.activeApplianceId = snap.activeApplianceId;
    this.highlightedPartId = snap.highlightedPartId;
    this.lastFaultCode = snap.lastFaultCode;
    this.readings = (snap.readings || []).map((r) => ({ ...r }));
    this.bom = (snap.bom || []).map((b) => ({ ...b }));
    this.stateVersion = (snap.stateVersion ?? this.stateVersion) + 1;
    writeStorage(STORAGE_BOM_KEY, this.bom);
    this.render();
  }

  getPartnerDirectory() {
    const sparesEl = document.getElementById("partner-link-spares");
    const toolsEl = document.getElementById("partner-link-tools");
    return [
      {
        name: "SparesDepot Indie Parts",
        role: "OEM and compatible spare parts cross-reference and counter pickup",
        url: sparesEl?.href || sparesEl?.getAttribute?.("href") || "http://localhost:8082/",
      },
      {
        name: "ToolCoop Neighborhood Tool Library",
        role: "Borrowable repair tools and weekend Repair Cafe volunteer benches",
        url: toolsEl?.href || toolsEl?.getAttribute?.("href") || "http://[::1]:8083/",
      },
    ];
  }

  getState() {
    const appliance = APPLIANCES[this.activeApplianceId];
    const bomTotalUsd = Number(this.bom.reduce((sum, item) => sum + item.priceUsd * item.qty, 0).toFixed(2));
    return {
      activeAppliance: {
        id: appliance.id,
        name: appliance.name,
        model: appliance.model,
        partIds: Object.keys(appliance.parts),
        availableFaultCodes: Object.keys(appliance.faultCodes),
      },
      allAppliances: Object.values(APPLIANCES).map((a) => ({
        id: a.id,
        name: a.name,
        faultCodes: Object.keys(a.faultCodes),
        partIds: Object.keys(a.parts),
      })),
      highlightedPartId: this.highlightedPartId,
      lastFaultCode: this.lastFaultCode,
      readings: this.readings.map((r) => ({ ...r })),
      bom: this.bom.map((b) => ({ ...b })),
      bomTotalUsd,
      bomTotalFormatted: `$${bomTotalUsd.toFixed(2)}`,
      exportedPacketCount: this.exportedPackets.length,
      stateVersion: this.stateVersion,
      partners: this.getPartnerDirectory(),
    };
  }

  selectAppliance(applianceId) {
    if (!Object.hasOwn(APPLIANCES, applianceId)) {
      return { ok: false, reason: `Unknown appliance "${applianceId}". Choose washer-fl-220 or espresso-e61-compact.`, field: "applianceId" };
    }
    this.activeApplianceId = applianceId;
    this.highlightedPartId = null;
    this.lastFaultCode = null;
    this.stateVersion += 1;
    this.render();
    return {
      ok: true,
      activeApplianceId: this.activeApplianceId,
      availableFaultCodes: Object.keys(APPLIANCES[applianceId].faultCodes),
      stateVersion: this.stateVersion,
    };
  }

  lookupErrorCode(applianceId, errorCode) {
    const appId = applianceId || this.activeApplianceId;
    if (!Object.hasOwn(APPLIANCES, appId)) {
      return { ok: false, reason: `Unknown appliance "${appId}".`, field: "applianceId" };
    }
    const normalized = String(errorCode || "").trim().toUpperCase();
    const fault = APPLIANCES[appId].faultCodes[normalized];
    if (!fault) {
      return {
        ok: false,
        reason: `Error code "${normalized}" is not listed for ${APPLIANCES[appId].name}. Valid codes: ${Object.keys(APPLIANCES[appId].faultCodes).join(", ")}.`,
        field: "errorCode",
      };
    }
    const part = APPLIANCES[appId].parts[fault.suspectPartId];
    return {
      ok: true,
      applianceId: appId,
      applianceName: APPLIANCES[appId].name,
      errorCode: fault.code,
      summary: fault.summary,
      suspectPartId: fault.suspectPartId,
      suspectPartName: part.name,
      requiredPartSpec: fault.requiredPartSpec,
      meterRange: fault.meterRange,
      safetyNote: fault.safetyNote,
      requiredTools: [...fault.requiredTools],
      steps: [...fault.steps],
    };
  }

  highlightSvgPart(partId) {
    const ownerEntry = Object.values(APPLIANCES).find((a) => Object.hasOwn(a.parts, partId));
    if (!ownerEntry) {
      return { ok: false, reason: `Unknown schematic part "${partId}".`, field: "partId" };
    }
    this.activeApplianceId = ownerEntry.id;
    this.highlightedPartId = partId;
    this.stateVersion += 1;
    this.render();
    this.bridge.spotlight(`#${partId}`, {
      label: "website_highlight_svg_part",
      effect: "write",
      detail: ownerEntry.parts[partId].name,
    });
    return {
      ok: true,
      applianceId: ownerEntry.id,
      part: { ...ownerEntry.parts[partId] },
      stateVersion: this.stateVersion,
    };
  }

  logMultimeterReading({ partId, value, unit }) {
    const ownerEntry = Object.values(APPLIANCES).find((a) => Object.hasOwn(a.parts, partId));
    if (!ownerEntry) {
      return { ok: false, reason: `Unknown part "${partId}".`, field: "partId" };
    }
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
      return { ok: false, reason: "Multimeter reading must be a non-negative number.", field: "value" };
    }
    const allowedUnits = ["ohm", "kohm", "mohm", "volt"];
    if (!allowedUnits.includes(unit)) {
      return { ok: false, reason: `Unit must be one of ${allowedUnits.join(", ")}.`, field: "unit" };
    }
    const part = ownerEntry.parts[partId];
    let verdict = "RECORDED";
    let detail = `Logged ${num} ${unit} (reference: ${part.meterRangeText})`;
    if (unit !== "volt" && part.meterMinOhm !== null && part.meterMaxOhm !== null) {
      const ohms = toOhms(num, unit);
      if (ohms >= part.meterMinOhm && ohms <= part.meterMaxOhm) {
        verdict = "IN-SPEC";
        detail = `Within expected range (${part.meterRangeText}).`;
      } else {
        verdict = "OUT-OF-SPEC";
        detail = `Outside expected range (${part.meterRangeText}) — component likely faulty.`;
      }
    }
    const reading = {
      id: `MR-${this.readings.length + 1}`,
      applianceId: ownerEntry.id,
      partId,
      partName: part.name,
      value: num,
      unit,
      verdict,
      detail,
      loggedAt: new Date().toISOString(),
    };
    this.readings.push(reading);
    this.stateVersion += 1;
    this.render();
    return {
      ok: true,
      reading: { ...reading },
      stateVersion: this.stateVersion,
    };
  }

  addToRepairBom({ sku, name, sourceSite, priceUsd, qty }) {
    const cleanSku = String(sku || "").trim();
    const cleanName = String(name || "").trim();
    const cleanSource = String(sourceSite || "SparesDepot").trim();
    const price = Number(priceUsd);
    const quantity = Number(qty);

    if (!cleanSku || cleanSku.length > 40) {
      return { ok: false, reason: "Provide a valid part SKU (1–40 characters).", field: "sku" };
    }
    if (!cleanName || cleanName.length > 90) {
      return { ok: false, reason: "Provide a valid part name (1–90 characters).", field: "name" };
    }
    if (!Number.isFinite(price) || price < 0 || price > 5000) {
      return { ok: false, reason: "Price must be between $0 and $5000.", field: "priceUsd" };
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
      return { ok: false, reason: "Quantity must be an integer between 1 and 20.", field: "qty" };
    }

    const existing = this.bom.find((item) => item.sku === cleanSku);
    if (existing) {
      existing.qty = Math.min(20, existing.qty + quantity);
      existing.priceUsd = Number(price.toFixed(2));
      existing.name = cleanName;
      existing.sourceSite = cleanSource;
    } else {
      this.bom.push({
        sku: cleanSku,
        name: cleanName,
        sourceSite: cleanSource,
        priceUsd: Number(price.toFixed(2)),
        qty: quantity,
      });
    }
    this.stateVersion += 1;
    writeStorage(STORAGE_BOM_KEY, this.bom);
    this.render();
    return {
      ok: true,
      bom: this.bom.map((b) => ({ ...b })),
      bomTotalFormatted: `$${this.bom.reduce((s, i) => s + i.priceUsd * i.qty, 0).toFixed(2)}`,
      stateVersion: this.stateVersion,
    };
  }

  removeFromRepairBom(sku) {
    const cleanSku = String(sku || "").trim();
    const idx = this.bom.findIndex((item) => item.sku === cleanSku);
    if (idx === -1) {
      return { ok: false, reason: `SKU "${cleanSku}" is not in the Repair BOM.`, field: "sku" };
    }
    this.bom.splice(idx, 1);
    this.stateVersion += 1;
    writeStorage(STORAGE_BOM_KEY, this.bom);
    this.render();
    return {
      ok: true,
      removedSku: cleanSku,
      bom: this.bom.map((b) => ({ ...b })),
      stateVersion: this.stateVersion,
    };
  }

  checkExportRepairPacket(args = {}) {
    const expected = args.expectedVersion;
    if (!Number.isInteger(expected) || expected !== this.stateVersion) {
      return {
        ok: false,
        reason: `Workbench state changed (expected version ${expected}, current version ${this.stateVersion}). Read the workbench state again before exporting.`,
        field: "expectedVersion",
      };
    }
    const label = String(args.technicianLabel || "").trim();
    if (!label || label.length > 60) {
      return { ok: false, reason: "Provide a short label (1–60 characters) for the repair packet.", field: "technicianLabel" };
    }
    if (this.bom.length === 0 && this.readings.length === 0 && !this.highlightedPartId) {
      return {
        ok: false,
        reason: "Highlight a component, log a multimeter reading, or add a part to the Repair BOM before exporting a Repair Packet.",
        field: "bom",
      };
    }
    const appliance = APPLIANCES[this.activeApplianceId];
    const bomTotalUsd = Number(this.bom.reduce((s, i) => s + i.priceUsd * i.qty, 0).toFixed(2));
    return {
      ok: true,
      technicianLabel: label,
      applianceName: appliance.name,
      highlightedPartName: this.highlightedPartId ? appliance.parts[this.highlightedPartId]?.name || this.highlightedPartId : "None",
      bomCount: this.bom.length,
      bomTotalFormatted: `$${bomTotalUsd.toFixed(2)}`,
      readingCount: this.readings.length,
    };
  }

  exportRepairPacket(args = {}) {
    const check = this.checkExportRepairPacket(args);
    if (!check.ok) {
      return check;
    }
    const appliance = APPLIANCES[this.activeApplianceId];
    const part = this.highlightedPartId ? appliance.parts[this.highlightedPartId] : null;
    const packetId = `WW-PKT-${String(this.exportedPackets.length + 1).padStart(3, "0")}`;
    const lines = [
      `# WrenchWeb Repair Packet (${packetId})`,
      `Prepared for: ${check.technicianLabel}`,
      `Appliance: ${appliance.name} (${appliance.model})`,
      `Suspect Component: ${part ? `${part.name} (${part.id})` : "Not selected"}`,
      "",
      "## Safety Checklist",
      `- ${part ? part.safety : "Unplug appliance from mains power and discharge water/pressure before opening panels."}`,
      "- Verify zero voltage with a calibrated multimeter before touching internal terminals.",
      "",
      "## Multimeter Log",
      ...(this.readings.length
        ? this.readings.map((r) => `- ${r.partName}: ${r.value} ${r.unit} -> ${r.verdict} (${r.detail})`)
        : ["- No readings logged yet."]),
      "",
      "## Repair Bill of Materials (BOM)",
      ...(this.bom.length
        ? this.bom.map((b) => `- ${b.sku} | ${b.name} (${b.sourceSite}) x${b.qty} @ $${b.priceUsd.toFixed(2)}`)
        : ["- No spare parts added yet."]),
      `Estimated Parts Total: ${check.bomTotalFormatted}`,
      "",
      "## Required Tools",
      ...(part ? part.tools.map((t) => `- ${t}`) : ["- Torx T20 Driver", "- Digital Multimeter"]),
    ];
    const markdown = lines.join("\n");
    const packet = {
      packetId,
      technicianLabel: check.technicianLabel,
      applianceId: appliance.id,
      bomCount: this.bom.length,
      bomTotalFormatted: check.bomTotalFormatted,
      readingCount: this.readings.length,
      markdown,
    };
    this.exportedPackets.push(packet);
    this.stateVersion += 1;
    this.render();

    const preview = document.getElementById("packet-preview");
    const content = document.getElementById("packet-content");
    if (preview) preview.hidden = false;
    if (content) content.textContent = markdown;

    return {
      ok: true,
      packetId,
      applianceName: appliance.name,
      bomCount: this.bom.length,
      bomTotalFormatted: check.bomTotalFormatted,
      readingCount: this.readings.length,
      markdown,
      stateVersion: this.stateVersion,
    };
  }

  render() {
    const appliance = APPLIANCES[this.activeApplianceId];
    const washerBtn = document.getElementById("btn-appliance-washer");
    const espressoBtn = document.getElementById("btn-appliance-espresso");
    if (washerBtn?.classList) washerBtn.classList.toggle("active", this.activeApplianceId === "washer-fl-220");
    if (espressoBtn?.classList) espressoBtn.classList.toggle("active", this.activeApplianceId === "espresso-e61-compact");

    const washerSvg = document.getElementById("svg-washer-fl-220");
    const espressoSvg = document.getElementById("svg-espresso-e61-compact");
    if (washerSvg) washerSvg.hidden = this.activeApplianceId !== "washer-fl-220";
    if (espressoSvg) espressoSvg.hidden = this.activeApplianceId !== "espresso-e61-compact";

    const meta = document.getElementById("appliance-meta");
    if (meta) {
      meta.textContent = `${appliance.name} (${appliance.id}) — Click any component or run a fault lookup.`;
    }

    const faultSelect = document.getElementById("fault-code-select");
    if (faultSelect && typeof faultSelect.replaceChildren === "function") {
      const first = new Option("Inspect fault code…", "");
      const opts = Object.values(appliance.faultCodes).map(
        (f) => new Option(`${f.code} — ${f.summary}`, f.code),
      );
      faultSelect.replaceChildren(first, ...opts);
    }

    for (const partId of ALL_PART_IDS) {
      const el = document.getElementById(partId);
      if (el?.classList) {
        el.classList.toggle("is-selected", partId === this.highlightedPartId);
      }
    }

    const part = this.highlightedPartId ? appliance.parts[this.highlightedPartId] : null;
    const nameEl = document.getElementById("inspector-part-name");
    const idEl = document.getElementById("inspector-part-id");
    const safetyEl = document.getElementById("inspector-safety");
    const specEl = document.getElementById("inspector-spec");
    const rangeEl = document.getElementById("inspector-meter-range");
    const toolsEl = document.getElementById("inspector-tools");
    const noteEl = document.getElementById("inspector-diag-note");

    if (nameEl) nameEl.textContent = part ? part.name : "Select a schematic component";
    if (idEl) idEl.textContent = part ? part.id : "none";
    if (safetyEl) safetyEl.textContent = part ? part.safety : "Always unplug the appliance from mains power and discharge residual water or pressure before opening panels.";
    if (specEl) specEl.textContent = part ? part.spec : "—";
    if (rangeEl) rangeEl.textContent = part ? part.meterRangeText : "—";
    if (toolsEl) toolsEl.textContent = part ? part.tools.join(", ") : "—";
    if (noteEl) {
      const matchingFault = part
        ? Object.values(appliance.faultCodes).find((f) => f.suspectPartId === part.id)
        : null;
      noteEl.textContent = matchingFault
        ? `Associated fault ${matchingFault.code}: ${matchingFault.summary}`
        : "Pick a part on the diagram or select a fault code above.";
    }

    const meterList = document.getElementById("meter-log-list");
    if (meterList && typeof meterList.replaceChildren === "function") {
      const items = this.readings.map((r) => {
        const li = document.createElement("li");
        li.textContent = `${r.partName}: ${r.value} ${r.unit} — ${r.verdict}`;
        return li;
      });
      meterList.replaceChildren(...items);
    }

    const versionEl = document.getElementById("state-version");
    if (versionEl) versionEl.textContent = String(this.stateVersion);

    const bomList = document.getElementById("bom-list");
    if (bomList && typeof bomList.replaceChildren === "function") {
      if (this.bom.length === 0) {
        const empty = document.createElement("li");
        empty.className = "bom-item";
        empty.textContent = "Repair BOM is empty. Add compatible parts manually or via the assistant.";
        bomList.replaceChildren(empty);
      } else {
        const nodes = this.bom.map((item) => {
          const li = document.createElement("li");
          li.className = "bom-item";
          const span = document.createElement("span");
          span.textContent = `${item.sku} · ${item.name} (${item.sourceSite}) ×${item.qty} — $${(item.priceUsd * item.qty).toFixed(2)}`;
          const rmBtn = document.createElement("button");
          rmBtn.type = "button";
          rmBtn.className = "btn-secondary btn-xs";
          rmBtn.textContent = "Remove";
          rmBtn.addEventListener("click", () => this.removeFromRepairBom(item.sku));
          li.append(span, rmBtn);
          return li;
        });
        bomList.replaceChildren(...nodes);
      }
    }

    const totalEl = document.getElementById("bom-total");
    if (totalEl) {
      const total = this.bom.reduce((s, i) => s + i.priceUsd * i.qty, 0);
      totalEl.textContent = `Estimated Parts Total: $${total.toFixed(2)}`;
    }
  }
}

export class App {
  static page = new DiagnosticsWorkbench();
}

App.page.init();
