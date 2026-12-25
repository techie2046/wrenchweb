// SparesDepot Indie Parts Catalog — Single Source of Truth (App.page)
import { createDomBridge } from "./vendor/agentic-dom-bridge.js";
import { SPARES_CATALOG, ALL_SPARES_SKUS, searchCompatibleParts } from "./catalog-data.js";

const STORAGE_THEME_KEY = "wrenchweb_spares_theme_v1";
const ALLOWED_WINDOWS = ["today-afternoon", "tomorrow-morning", "saturday-morning"];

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

class SparesCatalogPage {
  constructor() {
    this.bridge = createDomBridge({ maxHistory: 25, spotlightDurationMs: 2400 });
    this.filterAppliance = "";
    this.filterQuery = "";
    this.quoteBasket = [];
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

    document.getElementById("btn-filter-catalog")?.addEventListener("click", () => {
      this.filterAppliance = document.getElementById("filter-appliance")?.value || "";
      this.filterQuery = document.getElementById("filter-query")?.value || "";
      this.render();
    });

    document.getElementById("pickup-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const customerName = document.getElementById("pickup-name")?.value || "";
      const pickupWindow = document.getElementById("pickup-window")?.value || "saturday-morning";
      const res = this.reserveCounterPickup({
        customerName,
        pickupWindow,
        expectedVersion: this.stateVersion,
      });
      const fb = document.getElementById("pickup-feedback");
      if (fb) {
        fb.textContent = res.ok
          ? `Hold confirmed (${res.holdCode}): ${res.itemSummary} — Total ${res.totalFormatted} (${res.pickupWindow}).`
          : res.reason;
      }
    });
  }

  captureSnapshot() {
    return {
      quoteBasket: this.quoteBasket.map((b) => ({ ...b })),
      stateVersion: this.stateVersion,
    };
  }

  restoreSnapshot(snap) {
    if (!snap) return;
    this.quoteBasket = (snap.quoteBasket || []).map((b) => ({ ...b }));
    this.stateVersion = (snap.stateVersion ?? this.stateVersion) + 1;
    this.render();
  }

  getState() {
    const totalUsd = Number(this.quoteBasket.reduce((s, i) => s + i.priceUsd * i.qty, 0).toFixed(2));
    return {
      storeName: "SparesDepot Indie Parts",
      catalogCount: SPARES_CATALOG.length,
      catalogSkus: [...ALL_SPARES_SKUS],
      filterState: {
        applianceId: this.filterAppliance,
        query: this.filterQuery,
      },
      quoteBasket: this.quoteBasket.map((b) => ({ ...b })),
      quoteTotalUsd: totalUsd,
      quoteTotalFormatted: `$${totalUsd.toFixed(2)}`,
      reservationCount: this.reservations.length,
      stateVersion: this.stateVersion,
      pickupWindows: [...ALLOWED_WINDOWS],
    };
  }

  findCompatibleParts(args) {
    return searchCompatibleParts(args);
  }

  addToQuoteBasket(sku, qty = 1) {
    const part = SPARES_CATALOG.find((p) => p.sku === sku);
    if (!part) {
      return { ok: false, reason: `Unknown part SKU "${sku}".`, field: "sku" };
    }
    const quantity = Number(qty);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return { ok: false, reason: "Quantity must be an integer between 1 and 10.", field: "qty" };
    }
    if (quantity > part.inStock) {
      return { ok: false, reason: `Only ${part.inStock} units of ${sku} are currently in stock.`, field: "qty" };
    }

    const existing = this.quoteBasket.find((b) => b.sku === sku);
    if (existing) {
      if (existing.qty + quantity > part.inStock) {
        return { ok: false, reason: `Requested total exceeds available stock (${part.inStock}) for ${sku}.`, field: "qty" };
      }
      existing.qty += quantity;
    } else {
      this.quoteBasket.push({
        sku: part.sku,
        name: part.name,
        priceUsd: part.priceUsd,
        qty: quantity,
      });
    }
    this.stateVersion += 1;
    this.render();
    const totalUsd = Number(this.quoteBasket.reduce((s, i) => s + i.priceUsd * i.qty, 0).toFixed(2));
    return {
      ok: true,
      quoteBasket: this.quoteBasket.map((b) => ({ ...b })),
      quoteTotalFormatted: `$${totalUsd.toFixed(2)}`,
      stateVersion: this.stateVersion,
    };
  }

  checkReserveCounterPickup(args = {}) {
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.stateVersion) {
      return {
        ok: false,
        reason: `Quote basket changed (expected version ${args.expectedVersion}, current version ${this.stateVersion}). Read catalog state again first.`,
        field: "expectedVersion",
      };
    }
    if (this.quoteBasket.length === 0) {
      return {
        ok: false,
        reason: "Your quote basket is empty. Add at least one part SKU before reserving counter pickup.",
        field: "quoteBasket",
      };
    }
    const name = String(args.customerName || "").trim();
    if (!name || name.length > 60) {
      return {
        ok: false,
        reason: "Provide a pickup name (1–60 characters).",
        field: "customerName",
      };
    }
    const win = String(args.pickupWindow || "");
    if (!ALLOWED_WINDOWS.includes(win)) {
      return {
        ok: false,
        reason: `Choose a valid pickup hold window: ${ALLOWED_WINDOWS.join(", ")}.`,
        field: "pickupWindow",
      };
    }
    const totalUsd = Number(this.quoteBasket.reduce((s, i) => s + i.priceUsd * i.qty, 0).toFixed(2));
    const itemSummary = this.quoteBasket.map((i) => `${i.sku} x${i.qty}`).join(", ");
    return {
      ok: true,
      customerName: name,
      pickupWindow: win,
      itemSummary,
      totalUsd,
      totalFormatted: `$${totalUsd.toFixed(2)}`,
      holdDuration: "48 hours (pay at counter, no online charge)",
    };
  }

  reserveCounterPickup(args = {}) {
    const check = this.checkReserveCounterPickup(args);
    if (!check.ok) return check;

    const holdCode = `SD-HOLD-${String(this.reservations.length + 101)}`;
    const record = {
      holdCode,
      customerName: check.customerName,
      pickupWindow: check.pickupWindow,
      items: this.quoteBasket.map((i) => ({ ...i })),
      itemSummary: check.itemSummary,
      totalUsd: check.totalUsd,
      totalFormatted: check.totalFormatted,
    };
    this.reservations.push(record);
    this.quoteBasket = [];
    this.stateVersion += 1;
    this.render();

    const fb = document.getElementById("pickup-feedback");
    if (fb) {
      fb.textContent = `Hold confirmed (${holdCode}): ${record.itemSummary} — Total ${record.totalFormatted} (${record.pickupWindow}).`;
    }

    return {
      ok: true,
      holdCode,
      itemSummary: record.itemSummary,
      totalFormatted: record.totalFormatted,
      pickupWindow: record.pickupWindow,
      holdDuration: check.holdDuration,
      stateVersion: this.stateVersion,
    };
  }

  render() {
    const versionEl = document.getElementById("state-version");
    if (versionEl) versionEl.textContent = String(this.stateVersion);

    const catalogList = document.getElementById("catalog-list");
    if (catalogList && typeof catalogList.replaceChildren === "function") {
      const { matches } = searchCompatibleParts({
        applianceId: this.filterAppliance,
        query: this.filterQuery,
      });
      const cards = matches.map((part) => {
        const card = document.createElement("article");
        card.className = "part-card";
        const head = document.createElement("div");
        head.className = "part-card-head";
        const sku = document.createElement("span");
        sku.className = "sku-code";
        sku.textContent = part.sku;
        const badge = document.createElement("span");
        badge.className = `tier-badge ${part.tier === "OEM" ? "tier-oem" : ""}`;
        badge.textContent = part.tier;
        head.append(sku, badge);

        const title = document.createElement("strong");
        title.textContent = part.name;

        const price = document.createElement("div");
        price.className = "part-price";
        price.textContent = part.savingsUsd > 0
          ? `$${part.priceUsd.toFixed(2)} (Save $${part.savingsUsd.toFixed(2)} vs OEM $${part.oemPriceUsd.toFixed(2)})`
          : `$${part.priceUsd.toFixed(2)} OEM`;

        const meta = document.createElement("p");
        meta.className = "part-notes";
        meta.textContent = `${part.inStock} in stock · ${part.warrantyMonths}mo warranty · ${part.crossRefNotes}`;

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "btn-secondary";
        addBtn.textContent = "Add to Quote Basket";
        addBtn.addEventListener("click", () => this.addToQuoteBasket(part.sku, 1));

        card.append(head, title, price, meta, addBtn);
        return card;
      });
      catalogList.replaceChildren(...cards);
    }

    const basketList = document.getElementById("basket-list");
    if (basketList && typeof basketList.replaceChildren === "function") {
      if (this.quoteBasket.length === 0) {
        const empty = document.createElement("li");
        empty.textContent = "Quote basket is empty.";
        basketList.replaceChildren(empty);
      } else {
        const rows = this.quoteBasket.map((item) => {
          const li = document.createElement("li");
          li.textContent = `${item.sku} · ${item.name} ×${item.qty} — $${(item.priceUsd * item.qty).toFixed(2)}`;
          return li;
        });
        basketList.replaceChildren(...rows);
      }
    }

    const totalEl = document.getElementById("basket-total");
    if (totalEl) {
      const total = this.quoteBasket.reduce((s, i) => s + i.priceUsd * i.qty, 0);
      totalEl.textContent = `Quote Total: $${total.toFixed(2)}`;
    }
  }
}

export class App {
  static page = new SparesCatalogPage();
}

export { ALL_SPARES_SKUS };
App.page.init();
