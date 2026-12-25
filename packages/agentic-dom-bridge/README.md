# `agentic-dom-bridge`

A zero-dependency, MIT-licensed ES module for the **Open Agentic Web** developer community. Drop it into any static agentified website to wrap `site-actions.js` handlers with:

1. **Visual DOM & inline `<svg>` spotlighting** — Smoothly scrolls targeted elements (including `<g id="part-...">` SVG groups without disturbing `viewBox`) into view with animated effect-coded rings (**teal** for `read`, **amber** for `write`, **coral** for `irreversible`) and a floating action badge.
2. **AI-Safety Undo / Redo rollback** — Automatically snapshots `App.page` state before `write` actions execute, pushes immutable history entries on success, and restores prior state with one click.
3. **Live Agent Action Inspector** — Collapsible audit bar showing timestamp, origin, action name, effect badge, target selector, and Undo/Redo controls.
4. **Protocol-safe passthrough** — Never alters Open Agentic Web schemas, never swallows thrown errors, and never fabricates or hides `{ ok: false, reason }` refusals.

## Quick Start

```js
import { createDomBridge } from "./vendor/agentic-dom-bridge.js";

const bridge = createDomBridge({ maxHistory: 25, spotlightDurationMs: 2600 });
bridge.mountInspector(document.querySelector("#inspector-root"));

actions.register(
  bridge.wrapAction(
    {
      name: "highlight_svg_part",
      description: "Call only when the visitor asks. Highlights a schematic part.",
      effect: "write",
      inputSchema: { /* ... */ },
      execute: (args) => App.page.highlightSvgPart(args.partId),
    },
    {
      targetSelector: (args) => `#${args.partId}`,
      captureSnapshot: () => App.page.captureSnapshot(),
      restoreSnapshot: (snap) => App.page.restoreSnapshot(snap),
    },
  ),
);
```

## API

- `createDomBridge({ maxHistory = 25, spotlightDurationMs = 2600, onChange })`
- `bridge.spotlight(selectorOrElement, { label, effect, detail })`
- `bridge.wrapAction(actionDef, { targetSelector, captureSnapshot, restoreSnapshot })`
- `bridge.undoLast()` / `bridge.redoLast()`
- `bridge.getAuditLog()` / `bridge.getHistoryState()`
- `bridge.mountInspector(containerEl)`

## Running Tests

```bash
node --test "tests/*.test.mjs"
```
