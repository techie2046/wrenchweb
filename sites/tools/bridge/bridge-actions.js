// Actions shared by ToolCoop with WrenchWeb Diagnostics via the hidden action bridge.
// Strictly read-only; never shares write or irreversible actions with "*".
import {
  TOOL_INVENTORY,
  REPAIR_CAFE_SLOTS,
  checkToolsForDay,
  filterRepairCafeSlots,
} from "../coop-data.js";

class BridgeActions {
  static CALLERS = [
    "https://wrenchweb-diag.pages.dev",
  ];

  static registerActions(actions) {
    actions.register(BridgeActions.getCoopStateAction());
    actions.register(BridgeActions.checkToolAvailabilityAction());
    actions.register(BridgeActions.listRepairCafeSlotsAction());
  }

  static getCoopStateAction() {
    return {
      name: "get_coop_state",
      description: "Read ToolCoop's public borrowable tool inventory ($0 member deposit) and weekend Repair Cafe bench schedule. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ({
        coopName: "ToolCoop Neighborhood Tool Library & Repair Cafe",
        memberDepositPolicy: "$0 deposit for neighborhood members (3-day loan)",
        toolInventory: TOOL_INVENTORY.map((t) => ({ ...t, available: { ...t.available } })),
        repairCafeSlots: REPAIR_CAFE_SLOTS.map((s) => ({ ...s })),
      }),
    };
  }

  static checkToolAvailabilityAction() {
    return {
      name: "check_tool_availability",
      description: "Check Saturday or Sunday availability for one or more repair tools at ToolCoop. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["day"],
        properties: {
          tools: {
            type: "array",
            minItems: 0,
            maxItems: 8,
            items: {
              type: "string",
              minLength: 1,
              maxLength: 60,
            },
            description: "Tool names or IDs to check.",
          },
          day: {
            type: "string",
            enum: ["saturday", "sunday"],
            description: "Target weekend day.",
          },
        },
      },
      execute: (args) => checkToolsForDay(args),
    };
  }

  static listRepairCafeSlotsAction() {
    return {
      name: "list_repair_cafe_slots",
      description: "List open weekend Repair Cafe volunteer bench slots by day and specialty. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          day: {
            type: "string",
            enum: ["saturday", "sunday"],
            description: "Optional day filter.",
          },
          specialty: {
            type: "string",
            maxLength: 50,
            description: "Optional specialty keyword.",
          },
        },
      },
      execute: (args) => filterRepairCafeSlots(args),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
