// Registers WrenchWeb Diagnostics Workbench operations with the agent runtime,
// wrapped with agentic-dom-bridge for visual spotlighting, audit logging, and Undo/Redo.
import { App, ALL_APPLIANCE_IDS, ALL_PART_IDS, ALL_FAULT_CODES } from "./script.js";

const bridge = App.page.bridge;
const snapHooks = {
  captureSnapshot: () => App.page.captureSnapshot(),
  restoreSnapshot: (snap) => App.page.restoreSnapshot(snap),
};

class SiteActions {
  static registerActions(actions) {
    actions.register(bridge.wrapAction(SiteActions.getWorkbenchStateAction(), { targetSelector: "#schematic-panel" }));
    actions.register(bridge.wrapAction(SiteActions.selectApplianceAction(), { targetSelector: "#schematic-panel", ...snapHooks }));
    actions.register(bridge.wrapAction(SiteActions.lookupErrorCodeAction(), { targetSelector: "#part-inspector" }));
    actions.register(bridge.wrapAction(SiteActions.highlightSvgPartAction(), {
      targetSelector: (args) => `#${args.partId}`,
      ...snapHooks,
    }));
    actions.register(bridge.wrapAction(SiteActions.logMultimeterReadingAction(), { targetSelector: "#part-inspector", ...snapHooks }));
    actions.register(bridge.wrapAction(SiteActions.addToRepairBomAction(), { targetSelector: "#bom-panel", ...snapHooks }));
    actions.register(bridge.wrapAction(SiteActions.removeFromRepairBomAction(), { targetSelector: "#bom-panel", ...snapHooks }));
    actions.register(bridge.wrapAction(SiteActions.exportRepairPacketAction(), { targetSelector: "#bom-panel" }));
  }

  static getWorkbenchStateAction() {
    return {
      name: "get_workbench_state",
      description: "Read the active appliance, available fault codes, highlighted part, logged multimeter readings, current Repair BOM items, stateVersion, and partner directory links. Call before answering about workbench state or partner links, and again in any turn that exports a packet.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static selectApplianceAction() {
    return {
      name: "select_appliance",
      description: "Call only when the visitor asks to switch appliances. Switches the schematic viewer between washer-fl-220 and espresso-e61-compact and returns the new stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["applianceId"],
        properties: {
          applianceId: {
            type: "string",
            enum: ALL_APPLIANCE_IDS,
            description: "Appliance ID from website_get_workbench_state.",
          },
        },
      },
      execute: (args) => App.page.selectAppliance(args.applianceId),
    };
  }

  static lookupErrorCodeAction() {
    return {
      name: "lookup_error_code",
      description: "Read deterministic diagnostic steps, suspect part ID, required part spec string, multimeter range, safety note, and required tools for an appliance fault code. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["applianceId", "errorCode"],
        properties: {
          applianceId: {
            type: "string",
            enum: ALL_APPLIANCE_IDS,
            description: "Appliance ID (washer-fl-220 or espresso-e61-compact).",
          },
          errorCode: {
            type: "string",
            enum: ALL_FAULT_CODES,
            description: "Fault code to diagnose (e.g. E20, E10, NO-PRESSURE, COLD-BREW).",
          },
        },
      },
      execute: (args) => App.page.lookupErrorCode(args.applianceId, args.errorCode),
    };
  }

  static highlightSvgPartAction() {
    return {
      name: "highlight_svg_part",
      description: "Call only when the visitor asks or when identifying a failing component for them. Spotlights a specific part-* SVG group on the schematic and updates the Part Inspector panel. Returns updated stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["partId"],
        properties: {
          partId: {
            type: "string",
            enum: ALL_PART_IDS,
            description: "Schematic SVG part ID from website_lookup_error_code or website_get_workbench_state.",
          },
        },
      },
      execute: (args) => App.page.highlightSvgPart(args.partId),
    };
  }

  static logMultimeterReadingAction() {
    return {
      name: "log_multimeter_reading",
      description: "Call only when the visitor asks to log a multimeter reading. Records a resistance or voltage reading against a part, evaluates IN-SPEC or OUT-OF-SPEC deterministically, and returns the new stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["partId", "value", "unit"],
        properties: {
          partId: {
            type: "string",
            enum: ALL_PART_IDS,
            description: "Part ID measured.",
          },
          value: {
            type: "number",
            minimum: 0,
            maximum: 1000000,
            description: "Numeric measurement reported by the visitor.",
          },
          unit: {
            type: "string",
            enum: ["ohm", "kohm", "mohm", "volt"],
            description: "Unit of the measurement.",
          },
        },
      },
      execute: (args) => App.page.logMultimeterReading(args),
    };
  }

  static addToRepairBomAction() {
    return {
      name: "add_to_repair_bom",
      description: "Call only when the visitor asks to add a part to their Repair BOM. Adds a verified spare part (SKU, name, source site, priceUsd, qty) to the local Repair BOM and returns the new stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sku", "name", "sourceSite", "priceUsd", "qty"],
        properties: {
          sku: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "Part SKU from SparesDepot or the visitor.",
          },
          name: {
            type: "string",
            minLength: 1,
            maxLength: 90,
            description: "Part name.",
          },
          sourceSite: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Origin/store name such as SparesDepot.",
          },
          priceUsd: {
            type: "number",
            minimum: 0,
            maximum: 5000,
            description: "Unit price in USD.",
          },
          qty: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Quantity to add.",
          },
        },
      },
      execute: (args) => App.page.addToRepairBom(args),
    };
  }

  static removeFromRepairBomAction() {
    return {
      name: "remove_from_repair_bom",
      description: "Call only when the visitor asks to remove a part from the Repair BOM. Removes a SKU from the local Repair BOM and returns the new stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sku"],
        properties: {
          sku: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "SKU currently in the Repair BOM.",
          },
        },
      },
      execute: (args) => App.page.removeFromRepairBom(args.sku),
    };
  }

  static exportRepairPacketAction() {
    return {
      name: "export_repair_packet",
      description: "Generate a printable Markdown Repair Packet with safety checklist, multimeter log, Repair BOM, and required tools. In the turn you call it, first call website_get_workbench_state and pass the latest stateVersion in expectedVersion. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["technicianLabel", "expectedVersion"],
        properties: {
          technicianLabel: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Short label for who the repair packet is prepared for.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest stateVersion from website_get_workbench_state or the most recent write in this turn.",
          },
        },
      },
      execute: (args) => App.page.exportRepairPacket(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
