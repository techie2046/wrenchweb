// Actions shared by SparesDepot with WrenchWeb Diagnostics via the hidden action bridge.
// Strictly read-only; never shares write or irreversible actions with "*".
import { SPARES_CATALOG, ALL_SPARES_SKUS, searchCompatibleParts } from "../catalog-data.js";

class BridgeActions {
  static CALLERS = [
    "https://wrenchweb-diag.pages.dev",
  ];

  static registerActions(actions) {
    actions.register(BridgeActions.getCatalogStateAction());
    actions.register(BridgeActions.findCompatiblePartsAction());
  }

  static getCatalogStateAction() {
    return {
      name: "get_catalog_state",
      description: "Read SparesDepot's public spare parts catalog summary and available SKUs. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => ({
        storeName: "SparesDepot Indie Parts",
        catalogCount: SPARES_CATALOG.length,
        catalogSkus: [...ALL_SPARES_SKUS],
        pickupPolicy: "48-hour counter hold available on the SparesDepot page (no online payment).",
      }),
    };
  }

  static findCompatiblePartsAction() {
    return {
      name: "find_compatible_parts",
      description: "Search SparesDepot by partId, applianceId, or technical spec keywords. Returns OEM and compatible parts with prices, savings, warranty, and stock. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          partId: {
            type: "string",
            maxLength: 60,
            description: "Optional schematic part ID such as part-drain-pump.",
          },
          applianceId: {
            type: "string",
            maxLength: 60,
            description: "Optional appliance ID such as washer-fl-220.",
          },
          query: {
            type: "string",
            maxLength: 100,
            description: "Optional technical spec keywords.",
          },
        },
      },
      execute: (args) => searchCompatibleParts(args),
    };
  }
}

export const registerActions = BridgeActions.registerActions;
