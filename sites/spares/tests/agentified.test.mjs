// Integration & action tests for SparesDepot Indie Parts Catalog (sites/spares).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubElement } from "./stub_element.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "wrenchweb_spares";
const READ_ACTION = "get_catalog_state";
const WRITE_ACTION = "add_to_quote_basket";
const IRREVERSIBLE_ACTION = "reserve_counter_pickup";
const BASE = "http://localhost:8082";
const CALL_BUDGET = 16000;

globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.Option = StubOption;
const { registerActions } = await import("../site-actions.js");
const { AssistantMount } = await import("../site.js");

class SparesSiteTest {
  static async load() {
    const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
    const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
    return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
  }

  static scope() {
    return { base: BASE, network: NETWORK_NAME };
  }

  static async registry() {
    const registry = new ActionRegistry();
    await registerActions({ register: registry.register.bind(registry, SparesSiteTest.scope()) });
    return registry;
  }

  static context(loaded, registry, model, confirm) {
    return {
      network: loaded.network,
      manifest: loaded.manifest,
      actions: registry,
      baseOrigin: BASE,
      displayOrigin: new URL(BASE).host,
      trace: new TraceBus(),
      isTop: true,
      frontMan: loaded.network.findFrontMan(),
      history: [],
      llm: model,
      confirmWebsiteActions: confirm,
    };
  }

  static async tool(loaded, ctx, name) {
    const spec = loaded.network.getAgentSpec(loaded.network.findFrontMan());
    const table = await buildToolTable(ctx, spec, [], null);
    return table.toolByName.get(`website_${name}`);
  }

  static ref(registry, name) {
    for (const entry of registry.catalog(SparesSiteTest.scope())) {
      if (entry.name === name) return entry.ref;
    }
    throw new Error(`Action ${name} is not registered.`);
  }

  static async readState(registry) {
    const plan = registry.prepare({ kind: "action", action: SparesSiteTest.ref(registry, READ_ACTION), arguments: {} });
    const receipts = await registry.execute(plan, async () => true, "test-read");
    return receipts[0].result;
  }
}

test("network is valid, grounded, and bridge shares only read-only actions with exact caller", async () => {
  const loaded = await SparesSiteTest.load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  assert.equal(loaded.manifest.peer_policy.mode, "closed");

  const bridgeMod = await import("../bridge/bridge-actions.js");
  const defs = [];
  await bridgeMod.registerActions({ register: (d) => defs.push(d) });
  assert.equal(defs.length, 2);
  for (const def of defs) {
    assert.equal(def.effect, "read");
    assert.equal(def.availability, "bridge");
    assert.ok(!def.callerOrigins.includes("*"));
  }
});

test("read and search actions return deterministic OEM + compatible savings", async (t) => {
  const loaded = await SparesSiteTest.load();
  const registry = await SparesSiteTest.registry();
  const model = new ScriptedModel([
    { tool: `website_${READ_ACTION}`, arguments: {} },
    { text: "Catalog loaded." },
  ]);
  const ctx = SparesSiteTest.context(loaded, registry, model, async () => true);
  await runAgent(ctx, ctx.frontMan, "What parts do you stock?", null, []);
  assert.equal(model.toolResults(1)[0].status, "succeeded");
  const sent = model.calls[0];
  const totalChars = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  t.diagnostic(`Model call chars: ${totalChars}`);
  assert.ok(totalChars <= CALL_BUDGET);

  const searchTool = await SparesSiteTest.tool(loaded, ctx, "find_compatible_parts");
  const res = await dispatchToolCall(ctx, searchTool, { partId: "part-drain-pump" }, null, []);
  assert.equal(res.status, "succeeded");
  assert.equal(res.result.count, 2);
  assert.equal(res.result.matches[0].sku, "SP-DP-220-CMP");
  assert.equal(res.result.matches[0].savingsUsd, 36);
});

test("quote basket write and counter pickup irreversible action enforce version & pre-check", async () => {
  const loaded = await SparesSiteTest.load();
  const registry = await SparesSiteTest.registry();
  const unconfirmed = SparesSiteTest.context(loaded, registry, new ScriptedModel([]), undefined);
  assert.equal(await SparesSiteTest.tool(loaded, unconfirmed, IRREVERSIBLE_ACTION), undefined);

  const ctx = SparesSiteTest.context(loaded, registry, new ScriptedModel([]), async () => true);

  // Empty basket refuses counter pickup
  const initialState = await SparesSiteTest.readState(registry);
  const emptyCheck = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: { customerName: "Sam Lee", pickupWindow: "saturday-morning", expectedVersion: initialState.stateVersion },
  });
  assert.ok(emptyCheck.refusal);

  // Add part to quote basket
  const addTool = await SparesSiteTest.tool(loaded, ctx, WRITE_ACTION);
  const added = await dispatchToolCall(ctx, addTool, { sku: "SP-DP-220-CMP", qty: 2 }, null, []);
  assert.equal(added.result.ok, true);
  assert.equal(added.result.quoteTotalFormatted, "$56.00");

  // Invalid SKU rejected by schema
  await assert.rejects(dispatchToolCall(ctx, addTool, { sku: "BAD-SKU", qty: 1 }, null, []), /Invalid arguments/);

  const state = await SparesSiteTest.readState(registry);
  // Stale version refused
  const stale = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: { customerName: "Sam Lee", pickupWindow: "saturday-morning", expectedVersion: state.stateVersion - 1 },
  });
  assert.ok(stale.refusal);

  // Valid reservation succeeds
  const validArgs = { customerName: "Sam Lee", pickupWindow: "saturday-morning", expectedVersion: state.stateVersion };
  const dialog = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: validArgs,
  });
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.details["Quote Total"], "$56.00");

  const reserveTool = await SparesSiteTest.tool(loaded, ctx, IRREVERSIBLE_ACTION);
  const reserved = await dispatchToolCall(ctx, reserveTool, validArgs, null, []);
  assert.equal(reserved.status, "succeeded");
  assert.equal(reserved.result.ok, true);
  assert.match(reserved.result.holdCode, /^SD-HOLD-/);
});

test("assistant section filled in and bundled form guard rejects", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!page.includes("<Site name>") && !page.includes("TODO"));
  document.provide("#ns-input", [new StubElement("textarea")]);
  await assert.rejects(
    AssistantMount.review([
      { action: WRITE_ACTION, origin: BASE, effect: "write", arguments: {} },
      { action: IRREVERSIBLE_ACTION, origin: BASE, effect: "irreversible", arguments: {} },
    ]),
    /needs its own confirmation/,
  );
});
