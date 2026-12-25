// Integration & action tests for ToolCoop Neighborhood Tool Library & Repair Cafe (sites/tools).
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

const NETWORK_NAME = "wrenchweb_tools";
const READ_ACTION = "get_coop_state";
const IRREVERSIBLE_ACTION = "draft_tool_reservation";
const BASE = "http://[::1]:8083";
const CALL_BUDGET = 16000;

globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
globalThis.Option = StubOption;
const { registerActions } = await import("../site-actions.js");
const { AssistantMount } = await import("../site.js");

class ToolsSiteTest {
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
    await registerActions({ register: registry.register.bind(registry, ToolsSiteTest.scope()) });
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
    for (const entry of registry.catalog(ToolsSiteTest.scope())) {
      if (entry.name === name) return entry.ref;
    }
    throw new Error(`Action ${name} is not registered.`);
  }

  static async readState(registry) {
    const plan = registry.prepare({ kind: "action", action: ToolsSiteTest.ref(registry, READ_ACTION), arguments: {} });
    const receipts = await registry.execute(plan, async () => true, "test-read");
    return receipts[0].result;
  }
}

test("network is valid, grounded, and bridge shares only read-only actions with exact caller", async () => {
  const loaded = await ToolsSiteTest.load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  assert.equal(loaded.manifest.peer_policy.mode, "closed");

  const bridgeMod = await import("../bridge/bridge-actions.js");
  const defs = [];
  await bridgeMod.registerActions({ register: (d) => defs.push(d) });
  assert.equal(defs.length, 3);
  for (const def of defs) {
    assert.equal(def.effect, "read");
    assert.equal(def.availability, "bridge");
    assert.ok(!def.callerOrigins.includes("*"));
  }
});

test("read actions check tool availability and Repair Cafe slots within call budget", async (t) => {
  const loaded = await ToolsSiteTest.load();
  const registry = await ToolsSiteTest.registry();
  const model = new ScriptedModel([
    { tool: `website_${READ_ACTION}`, arguments: {} },
    { text: "ToolCoop ready." },
  ]);
  const ctx = ToolsSiteTest.context(loaded, registry, model, async () => true);
  await runAgent(ctx, ctx.frontMan, "What tools can I borrow?", null, []);
  assert.equal(model.toolResults(1)[0].status, "succeeded");
  const sent = model.calls[0];
  const totalChars = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  t.diagnostic(`Model call chars: ${totalChars}`);
  assert.ok(totalChars <= CALL_BUDGET);

  const availTool = await ToolsSiteTest.tool(loaded, ctx, "check_tool_availability");
  const sat = await dispatchToolCall(ctx, availTool, { tools: ["Torx T20", "Digital Multimeter"], day: "saturday" }, null, []);
  assert.equal(sat.result.ok, true);
  assert.equal(sat.result.results.length, 2);
  assert.equal(sat.result.results[0].availableOnDay, true);
  assert.equal(sat.result.results[1].availableOnDay, true);

  const cafeTool = await ToolsSiteTest.tool(loaded, ctx, "list_repair_cafe_slots");
  const slots = await dispatchToolCall(ctx, cafeTool, { day: "saturday", specialty: "Appliances" }, null, []);
  assert.equal(slots.result.ok, true);
  assert.equal(slots.result.count, 1);
  assert.equal(slots.result.slots[0].slotId, "RC-SAT-AM");
});

test("draft_tool_reservation enforces confirmation, availability, and version guard", async () => {
  const loaded = await ToolsSiteTest.load();
  const registry = await ToolsSiteTest.registry();
  const unconfirmed = ToolsSiteTest.context(loaded, registry, new ScriptedModel([]), undefined);
  assert.equal(await ToolsSiteTest.tool(loaded, unconfirmed, IRREVERSIBLE_ACTION), undefined);

  const state = await ToolsSiteTest.readState(registry);

  // Tool unavailable on Saturday (TL-INSUL-TEST) refused before dialog
  const unavail = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: {
      toolIds: ["TL-INSUL-TEST"],
      pickupDay: "saturday",
      memberName: "Sam Lee",
      expectedVersion: state.stateVersion,
    },
  });
  assert.ok(unavail.refusal);

  // Stale version refused
  const stale = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: {
      toolIds: ["TL-TORX-SET"],
      pickupDay: "saturday",
      memberName: "Sam Lee",
      expectedVersion: state.stateVersion + 1,
    },
  });
  assert.ok(stale.refusal);

  // Valid reservation succeeds
  const validArgs = {
    toolIds: ["TL-TORX-SET", "TL-DMM-600"],
    pickupDay: "saturday",
    memberName: "Sam Lee",
    expectedVersion: state.stateVersion,
  };
  const dialog = AssistantMount.dialogContent({
    action: IRREVERSIBLE_ACTION,
    origin: BASE,
    effect: "irreversible",
    arguments: validArgs,
  });
  assert.equal(dialog.refusal, undefined);
  assert.equal(dialog.details["Return Deadline"], "Tuesday 18:00");

  const ctx = ToolsSiteTest.context(loaded, registry, new ScriptedModel([]), async () => true);
  const resTool = await ToolsSiteTest.tool(loaded, ctx, IRREVERSIBLE_ACTION);
  const drafted = await dispatchToolCall(ctx, resTool, validArgs, null, []);
  assert.equal(drafted.status, "succeeded");
  assert.equal(drafted.result.ok, true);
  assert.match(drafted.result.reservationCode, /^TC-RES-/);
});

test("assistant section is filled in and partner action uses runtime dialog", async () => {
  const page = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!page.includes("<Site name>") && !page.includes("TODO"));
  const runtimeReviews = [];
  AssistantMount.defaultReview = async (items) => {
    runtimeReviews.push(items);
    return false;
  };
  document.provide("#ns-input", [new StubElement("textarea")]);
  assert.equal(
    await AssistantMount.review([
      { action: IRREVERSIBLE_ACTION, origin: "https://partner.example", effect: "irreversible", arguments: {} },
    ]),
    false,
  );
  assert.equal(runtimeReviews.length, 1);
});
