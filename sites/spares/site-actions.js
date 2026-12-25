// Registers SparesDepot site actions wrapped with agentic-dom-bridge.
import { App, ALL_SPARES_SKUS } from "./script.js";

const bridge = App.page.bridge;
const snapHooks = {
  captureSnapshot: () => App.page.captureSnapshot(),
  restoreSnapshot: (snap) => App.page.restoreSnapshot(snap),
};

class SiteActions {
  static registerActions(actions) {
    actions.register(bridge.wrapAction(SiteActions.getCatalogStateAction(), { targetSelector: "#catalog-panel" }));
    actions.register(bridge.wrapAction(SiteActions.findCompatiblePartsAction(), { targetSelector: "#catalog-panel" }));
    actions.register(bridge.wrapAction(SiteActions.addToQuoteBasketAction(), { targetSelector: "#basket-panel", ...snapHooks }));
    actions.register(bridge.wrapAction(SiteActions.reserveCounterPickupAction(), { targetSelector: "#basket-panel" }));
  }

  static getCatalogStateAction() {
    return {
      name: "get_catalog_state",
      description: "Read the SparesDepot catalog summary, active filters, current quote basket, pickup windows, and stateVersion. Call before answering about catalog or basket state, and again in any turn that reserves counter pickup.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static findCompatiblePartsAction() {
    return {
      name: "find_compatible_parts",
      description: "Search SparesDepot deterministically by partId, applianceId, or technical spec keywords. Returns OEM and compatible replacement options with prices, stock, warranty, and savings vs OEM. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          partId: {
            type: "string",
            maxLength: 60,
            description: "Optional WrenchWeb schematic part ID such as part-drain-pump.",
          },
          applianceId: {
            type: "string",
            maxLength: 60,
            description: "Optional appliance ID such as washer-fl-220 or espresso-e61-compact.",
          },
          query: {
            type: "string",
            maxLength: 100,
            description: "Optional technical spec keywords such as '220V 30W drain pump'.",
          },
        },
      },
      execute: (args) => App.page.findCompatibleParts(args),
    };
  }

  static addToQuoteBasketAction() {
    return {
      name: "add_to_quote_basket",
      description: "Call only when the visitor asks to add a part to the quote basket. Adds a SKU and quantity to the local quote basket and returns the new stateVersion.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["sku", "qty"],
        properties: {
          sku: {
            type: "string",
            enum: ALL_SPARES_SKUS,
            description: "Valid SKU from website_find_compatible_parts or website_get_catalog_state.",
          },
          qty: {
            type: "integer",
            minimum: 1,
            maximum: 10,
            description: "Quantity to add.",
          },
        },
      },
      execute: (args) => App.page.addToQuoteBasket(args.sku, args.qty),
    };
  }

  static reserveCounterPickupAction() {
    return {
      name: "reserve_counter_pickup",
      description: "Reserve the current quote basket for 48-hour counter pickup (no online payment). In the turn you call it, first call website_get_catalog_state and pass the latest stateVersion in expectedVersion. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["customerName", "pickupWindow", "expectedVersion"],
        properties: {
          customerName: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Visitor's name for the counter pickup hold.",
          },
          pickupWindow: {
            type: "string",
            enum: ["today-afternoon", "tomorrow-morning", "saturday-morning"],
            description: "Preferred counter pickup hold window.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "Latest stateVersion from website_get_catalog_state or the last basket write in this turn.",
          },
        },
      },
      execute: (args) => App.page.reserveCounterPickup(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
