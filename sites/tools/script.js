// ToolCoop Neighborhood Tool Library & Repair Cafe — Single Source of Truth (App.page)
import { createDomBridge } from "./vendor/agentic-dom-bridge.js";
import {
  TOOL_INVENTORY,
  REPAIR_CAFE_SLOTS,
  ALL_TOOL_IDS,
  checkToolsForDay,
  filterRepairCafeSlots,
} from "./coop-data.js";

const STORAGE_THEME_KEY = "wrenchweb_tools_theme_v1";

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
    // Ignore storage issues in stubbed environments
  }
}

class ToolCoopPage {
  constructor() {
    this.bridge = createDomBridge({ maxHistory: 25, spotlightDurationMs: 2400 });
    this.selectedDay = "saturday";
    this.reservations = [];
    this.stateVersion = 0;
  }

  init() {
    this.applyTheme(readStorage(STORAGE_THEME_KEY, "light"));
    const inspectorRoot = document.getElementById("dom-bridge-inspector");
    if (inspectorRoot) {
      this.bridge.mountInspector(inspectorRoot);
    }
    this.bindEvents();
    this.render();
  }

  applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    if (document.documentElement?.setAttribute) {
      document.documentElement.setAttribute("data-theme", next);
    }
    const toggle = document.getElementById("btn-theme-toggle");
    if (toggle) toggle.textContent = next === "dark" ? "Light Theme" : "Dark Theme";
    writeStorage(STORAGE_THEME_KEY, next);
  }

  bindEvents() {
    document.getElementById("btn-theme-toggle")?.addEventListener("click", () => {
      const current = document.documentElement?.getAttribute?.("data-theme") === "dark" ? "dark" : "light";
      this.applyTheme(current === "dark" ? "light" : "dark");
    });

    document.getElementById("day-filter")?.addEventListener("change", (e) => {
      this.selectedDay = e.target.value === "sunday" ? "sunday" : "saturday";
      this.render();
    });

    document.getElementById("reservation-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const memberName = document.getElementById("res-member")?.value || "";
      const pickupDay = document.getElementById("res-day")?.value || "saturday";
      const toolId = document.getElementById("res-tool")?.value || "TL-TORX-SET";
      const res = this.draftToolReservation({
        toolIds: [toolId],
        pickupDay,
        memberName,
        expectedVersion: this.stateVersion,
      });
      const fb = document.getElementById("res-feedback");
      if (fb) {
        fb.textContent = res.ok
          ? `Reservation ${res.reservationCode} drafted for ${res.pickupDay} (${res.toolNames.join(", ")}) — Return by ${res.returnDeadline}.`
          : res.reason;
      }
    });
  }

  getState() {
    return {
      coopName: "ToolCoop Neighborhood Tool Library & Repair Cafe",
      memberDepositPolicy: "$0 deposit for neighborhood members (3-day loan)",
      toolInventory: TOOL_INVENTORY.map((t) => ({ ...t, available: { ...t.available } })),
      repairCafeSlots: REPAIR_CAFE_SLOTS.map((s) => ({ ...s })),
      activeDraftReservations: this.reservations.map((r) => ({ ...r })),
      stateVersion: this.stateVersion,
    };
  }

  checkToolAvailability(args) {
    return checkToolsForDay(args);
  }

  listRepairCafeSlots(args) {
    return filterRepairCafeSlots(args);
  }

  checkToolReservation(args = {}) {
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.stateVersion) {
      return {
        ok: false,
        reason: `ToolCoop state changed (expected version ${args.expectedVersion}, current version ${this.stateVersion}). Read coop state again first.`,
        field: "expectedVersion",
      };
    }
    const memberName = String(args.memberName || "").trim();
    if (!memberName || memberName.length > 60) {
      return { ok: false, reason: "Provide a member name (1–60 characters).", field: "memberName" };
    }
    const day = String(args.pickupDay || "").trim().toLowerCase();
    if (day !== "saturday" && day !== "sunday") {
      return { ok: false, reason: 'Pickup day must be "saturday" or "sunday".', field: "pickupDay" };
    }
    const ids = Array.isArray(args.toolIds) ? [...new Set(args.toolIds)] : [];
    if (ids.length === 0 || ids.length > 4) {
      return { ok: false, reason: "Choose between 1 and 4 valid tool IDs.", field: "toolIds" };
    }

    const resolvedTools = [];
    for (const id of ids) {
      const tool = TOOL_INVENTORY.find((t) => t.toolId === id);
      if (!tool) {
        return { ok: false, reason: `Unknown tool ID "${id}".`, field: "toolIds" };
      }
      if (!tool.available[day]) {
        return { ok: false, reason: `${tool.name} (${tool.toolId}) is not available on ${day}.`, field: "toolIds" };
      }
      resolvedTools.push(tool);
    }

    const returnDeadline = day === "saturday" ? "Tuesday 18:00" : "Wednesday 18:00";
    return {
      ok: true,
      memberName,
      pickupDay: day,
      returnDeadline,
      toolIds: resolvedTools.map((t) => t.toolId),
      toolNames: resolvedTools.map((t) => t.name),
      depositFormatted: "$0.00 (Member Tool Lending)",
    };
  }

  draftToolReservation(args = {}) {
    const check = this.checkToolReservation(args);
    if (!check.ok) return check;

    const reservationCode = `TC-RES-${String(this.reservations.length + 201)}`;
    const record = {
      reservationCode,
      memberName: check.memberName,
      pickupDay: check.pickupDay,
      returnDeadline: check.returnDeadline,
      toolIds: [...check.toolIds],
      toolNames: [...check.toolNames],
      depositFormatted: check.depositFormatted,
    };
    this.reservations.push(record);
    this.stateVersion += 1;
    this.render();

    const fb = document.getElementById("res-feedback");
    if (fb) {
      fb.textContent = `Reservation ${reservationCode} drafted for ${record.pickupDay} (${record.toolNames.join(", ")}) — Return by ${record.returnDeadline}.`;
    }

    return {
      ok: true,
      ...record,
      stateVersion: this.stateVersion,
    };
  }

  render() {
    const versionEl = document.getElementById("state-version");
    if (versionEl) versionEl.textContent = String(this.stateVersion);

    const toolList = document.getElementById("tool-list");
    if (toolList && typeof toolList.replaceChildren === "function") {
      const cards = TOOL_INVENTORY.map((tool) => {
        const card = document.createElement("article");
        card.className = "tool-card";
        const head = document.createElement("div");
        head.className = "tool-head";
        const id = document.createElement("span");
        id.className = "tool-id";
        id.textContent = tool.toolId;
        const avail = Boolean(tool.available[this.selectedDay]);
        const badge = document.createElement("span");
        badge.className = `avail-badge ${avail ? "" : "out"}`;
        badge.textContent = avail ? `Available (${this.selectedDay})` : `Checked out (${this.selectedDay})`;
        head.append(id, badge);

        const name = document.createElement("strong");
        name.textContent = tool.name;
        const notes = document.createElement("p");
        notes.className = "tool-notes";
        notes.textContent = `${tool.branch} · $0 deposit · ${tool.notes}`;

        card.append(head, name, notes);
        return card;
      });
      toolList.replaceChildren(...cards);
    }

    const cafeList = document.getElementById("cafe-list");
    if (cafeList && typeof cafeList.replaceChildren === "function") {
      const rows = REPAIR_CAFE_SLOTS.map((slot) => {
        const li = document.createElement("li");
        li.textContent = `${slot.window} · ${slot.specialty} (${slot.branch}) — ${slot.openBenches} open benches · Volunteer: ${slot.leadVolunteer}`;
        return li;
      });
      cafeList.replaceChildren(...rows);
    }

    const resList = document.getElementById("res-list");
    if (resList && typeof resList.replaceChildren === "function") {
      const rows = this.reservations.map((r) => {
        const li = document.createElement("li");
        li.textContent = `${r.reservationCode} · ${r.toolIds.join(", ")} · ${r.pickupDay} (Return: ${r.returnDeadline})`;
        return li;
      });
      resList.replaceChildren(...rows);
    }
  }
}

export class App {
  static page = new ToolCoopPage();
}

export { ALL_TOOL_IDS };
App.page.init();
