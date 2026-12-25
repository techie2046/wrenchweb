import assert from "node:assert/strict";
import test from "node:test";
import { createDomBridge } from "../src/agentic-dom-bridge.js";

function makeFakeElement(tagName = "div", id = "") {
  const classes = new Set();
  const attrs = new Map();
  let scrolled = false;
  return {
    tagName,
    id,
    namespaceURI: tagName === "g" ? "http://www.w3.org/2000/svg" : "http://www.w3.org/1999/xhtml",
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      has: (n) => classes.has(n),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    removeAttribute: (k) => attrs.delete(k),
    getAttribute: (k) => attrs.get(k),
    scrollIntoView: () => {
      scrolled = true;
    },
    get wasScrolled() {
      return scrolled;
    },
  };
}

test("spotlight applies DOM and SVG classes without breaking SVG layout", () => {
  const bridge = createDomBridge({ spotlightDurationMs: 500 });
  const svgGroup = makeFakeElement("g", "part-drain-pump");
  const domBox = makeFakeElement("div", "bom-panel");

  const svgRes = bridge.spotlight(svgGroup, { label: "website_highlight_svg_part", effect: "write" });
  assert.equal(svgRes.ok, true);
  assert.equal(svgRes.svg, true);
  assert.equal(svgGroup.wasScrolled, true);
  assert.equal(svgGroup.classList.has("adb-svg-spotlight"), true);
  assert.equal(svgGroup.classList.has("adb-effect-write"), true);
  assert.equal(svgGroup.getAttribute("data-adb-label"), "website_highlight_svg_part");

  const domRes = bridge.spotlight(domBox, { label: "website_get_workbench_state", effect: "read" });
  assert.equal(domRes.ok, true);
  assert.equal(domRes.svg, false);
  assert.equal(domBox.classList.has("adb-dom-spotlight"), true);
  assert.equal(domBox.classList.has("adb-effect-read"), true);
});

test("wrapAction preserves { ok: false, reason } refusals and does not push undo history", async () => {
  let state = { items: [] };
  const bridge = createDomBridge();

  const wrapped = bridge.wrapAction(
    {
      name: "add_to_bom",
      effect: "write",
      execute: (args) => {
        if (!args.sku) return { ok: false, reason: "Missing SKU.", field: "sku" };
        state = { items: [...state.items, args.sku] };
        return { ok: true, items: state.items };
      },
    },
    {
      captureSnapshot: () => ({ items: [...state.items] }),
      restoreSnapshot: (snap) => {
        state = { items: [...snap.items] };
      },
    },
  );

  const refusal = await wrapped.execute({ sku: "" });
  assert.deepEqual(refusal, { ok: false, reason: "Missing SKU.", field: "sku" });
  assert.equal(bridge.getHistoryState().canUndo, false);
  assert.equal(bridge.getAuditLog().length, 1);
  assert.equal(bridge.getAuditLog()[0].status, "refused");
});

test("undoLast and redoLast restore exact prior and subsequent state", async () => {
  let state = { selected: null, version: 0 };
  const bridge = createDomBridge();

  const wrapped = bridge.wrapAction(
    {
      name: "highlight_svg_part",
      effect: "write",
      execute: ({ partId }) => {
        state = { selected: partId, version: state.version + 1 };
        return { ok: true, state };
      },
    },
    {
      targetSelector: ({ partId }) => `#${partId}`,
      captureSnapshot: () => ({ ...state }),
      restoreSnapshot: (snap) => {
        state = { ...snap };
      },
    },
  );

  await wrapped.execute({ partId: "part-drain-pump" });
  assert.deepEqual(state, { selected: "part-drain-pump", version: 1 });
  assert.equal(bridge.getHistoryState().undoCount, 1);

  await wrapped.execute({ partId: "part-inlet-valve" });
  assert.deepEqual(state, { selected: "part-inlet-valve", version: 2 });
  assert.equal(bridge.getHistoryState().undoCount, 2);

  const undo1 = bridge.undoLast();
  assert.equal(undo1.ok, true);
  assert.deepEqual(state, { selected: "part-drain-pump", version: 1 });
  assert.equal(bridge.getHistoryState().redoCount, 1);

  const undo2 = bridge.undoLast();
  assert.equal(undo2.ok, true);
  assert.deepEqual(state, { selected: null, version: 0 });
  assert.equal(bridge.getHistoryState().canUndo, false);

  const redo1 = bridge.redoLast();
  assert.equal(redo1.ok, true);
  assert.deepEqual(state, { selected: "part-drain-pump", version: 1 });

  const redo2 = bridge.redoLast();
  assert.equal(redo2.ok, true);
  assert.deepEqual(state, { selected: "part-inlet-valve", version: 2 });
  assert.equal(bridge.getHistoryState().canRedo, false);
});

test("audit log and undo history enforce maxHistory limit", async () => {
  let count = 0;
  const bridge = createDomBridge({ maxHistory: 3 });

  const wrapped = bridge.wrapAction(
    {
      name: "increment",
      effect: "write",
      execute: () => {
        count += 1;
        return { ok: true, count };
      },
    },
    {
      captureSnapshot: () => ({ count }),
      restoreSnapshot: (snap) => {
        count = snap.count;
      },
    },
  );

  for (let i = 0; i < 6; i += 1) {
    await wrapped.execute({});
  }

  assert.equal(count, 6);
  assert.equal(bridge.getAuditLog().length, 3);
  assert.equal(bridge.getHistoryState().undoCount, 3);
});
