// Registers ToolCoop site actions wrapped with agentic-dom-bridge.
import { App, ALL_TOOL_IDS } from "./script.js";

const bridge = App.page.bridge;

class SiteActions {
  static registerActions(actions) {
    actions.register(bridge.wrapAction(SiteActions.getCoopStateAction(), { targetSelector: "#tools-panel" }));
    actions.register(bridge.wrapAction(SiteActions.checkToolAvailabilityAction(), { targetSelector: "#tools-panel" }));
    actions.register(bridge.wrapAction(SiteActions.listRepairCafeSlotsAction(), { targetSelector: "#cafe-panel" }));
    actions.register(bridge.wrapAction(SiteActions.draftToolReservationAction(), { targetSelector: "#reservation-panel" }));
  }

  static getCoopStateAction() {
    return {
      name: "get_coop_state",
      description: "Read ToolCoop's borrowable tool inventory, weekend Repair Cafe bench schedule, active draft reservations, and stateVersion. Call before answering about inventory or drafting a reservation.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static checkToolAvailabilityAction() {
    return {
      name: "check_tool_availability",
      description: "Check weekend availability ($0 member deposit) for one or more requested repair tool names or IDs on saturday or sunday. Changes nothing.",
      effect: "read",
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
            description: "Optional list of tool names or IDs such as ['Torx T20', 'Digital Multimeter'].",
          },
          day: {
            type: "string",
            enum: ["saturday", "sunday"],
            description: "Target weekend day to check availability.",
          },
        },
      },
      execute: (args) => App.page.checkToolAvailability(args),
    };
  }

  static listRepairCafeSlotsAction() {
    return {
      name: "list_repair_cafe_slots",
      description: "List upcoming weekend Repair Cafe volunteer bench slots filtered by optional day (saturday/sunday) or specialty (Appliances, Small Espresso & Electronics). Changes nothing.",
      effect: "read",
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
            description: "Optional specialty keyword such as Appliances or Espresso.",
          },
        },
      },
      execute: (args) => App.page.listRepairCafeSlots(args),
    };
  }

  static draftToolReservationAction() {
    return {
      name: "draft_tool_reservation",
      description: "Draft a local ToolCoop tool borrow reservation with $0 member deposit. In the turn you call it, first call website_get_coop_state and pass the latest stateVersion in expectedVersion. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["toolIds", "pickupDay", "memberName", "expectedVersion"],
        properties: {
          toolIds: {
            type: "array",
            minItems: 1,
            maxItems: 4,
            items: {
              type: "string",
              enum: ALL_TOOL_IDS,
            },
            description: "Valid tool IDs from website_check_tool_availability or website_get_coop_state.",
          },
          pickupDay: {
            type: "string",
            enum: ["saturday", "sunday"],
            description: "Pickup day for the 3-day loan.",
          },
          memberName: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Member name for the reservation.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest stateVersion from website_get_coop_state in this turn.",
          },
        },
      },
      execute: (args) => App.page.draftToolReservation(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
