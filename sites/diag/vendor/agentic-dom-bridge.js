/**
 * agentic-dom-bridge
 *
 * Zero-dependency ES module that wraps Open Agentic Web site-actions.js handlers
 * with visual DOM/SVG spotlighting, a live audit trail, and AI-safety Undo/Redo rollback.
 *
 * MIT License — safe to drop into any static Open Agentic Web site.
 */

const VALID_EFFECTS = new Set(["read", "write", "irreversible"]);

function cloneSnapshot(value) {
  if (value === undefined) return undefined;
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // Fall through to JSON clone for stubbed or proxy objects
    }
  }
  return JSON.parse(JSON.stringify(value));
}

function formatTime(iso) {
  try {
    const d = new Date(iso);
    return d.toTimeString().slice(0, 8);
  } catch {
    return iso;
  }
}

function resolveElement(selectorOrElement) {
  if (!selectorOrElement) return null;
  if (typeof selectorOrElement === "string") {
    if (typeof document === "undefined" || typeof document.querySelector !== "function") {
      return null;
    }
    try {
      return document.querySelector(selectorOrElement);
    } catch {
      return null;
    }
  }
  if (typeof selectorOrElement === "object") {
    return selectorOrElement;
  }
  return null;
}

function isSvgElement(el) {
  if (!el) return false;
  if (typeof SVGElement !== "undefined" && el instanceof SVGElement) return true;
  if (el.namespaceURI === "http://www.w3.org/2000/svg") return true;
  const tag = String(el.tagName || "").toLowerCase();
  return tag === "svg" || tag === "g" || tag === "path" || tag === "rect" || tag === "circle" || tag === "polygon" || tag === "ellipse";
}

/**
 * Create a DOM Bridge instance for visual spotlighting, audit logging, and Undo/Redo.
 *
 * @param {object} [options]
 * @param {number} [options.maxHistory=25] Max entries kept in undo/redo stacks and audit log.
 * @param {number} [options.spotlightDurationMs=2600] How long the visual spotlight remains active.
 * @param {function} [options.onChange] Optional callback invoked whenever audit log or stacks change.
 */
export function createDomBridge(options = {}) {
  const maxHistory = Math.max(1, Number(options.maxHistory ?? 25));
  const spotlightDurationMs = Math.max(200, Number(options.spotlightDurationMs ?? 2600));
  const onChange = typeof options.onChange === "function" ? options.onChange : null;

  const undoStack = [];
  const redoStack = [];
  const auditLog = [];
  const mountedInspectors = new Set();
  const activeTimers = new Map();
  let activeBadgeEl = null;
  let badgeTimer = null;
  let seq = 0;

  function notify() {
    for (const inspector of mountedInspectors) {
      inspector.render();
    }
    if (onChange) {
      try {
        onChange({
          auditLog: getAuditLog(),
          canUndo: undoStack.length > 0,
          canRedo: redoStack.length > 0,
          undoCount: undoStack.length,
          redoCount: redoStack.length,
        });
      } catch {
        // Listener errors must never break site actions
      }
    }
  }

  function pushAudit(entry) {
    seq += 1;
    const record = {
      id: seq,
      timestamp: new Date().toISOString(),
      origin: typeof location !== "undefined" && location?.origin ? location.origin : "local",
      ...entry,
    };
    auditLog.push(record);
    while (auditLog.length > maxHistory) {
      auditLog.shift();
    }
    notify();
    return record;
  }

  function removeFloatingBadge() {
    if (badgeTimer) {
      clearTimeout(badgeTimer);
      badgeTimer = null;
    }
    if (activeBadgeEl && typeof activeBadgeEl.remove === "function") {
      activeBadgeEl.remove();
    }
    activeBadgeEl = null;
  }

  function showFloatingBadge(el, label, effect, detail) {
    if (typeof document === "undefined" || !document.body || typeof el?.getBoundingClientRect !== "function") {
      return;
    }
    removeFloatingBadge();
    const rect = el.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      return;
    }
    const badge = document.createElement("div");
    badge.className = `adb-floating-badge adb-effect-${effect}`;
    badge.setAttribute("role", "status");
    badge.setAttribute("aria-live", "polite");
    badge.textContent = detail ? `${label} — ${detail}` : label;

    const top = Math.max(8, rect.top + (typeof window !== "undefined" ? window.scrollY : 0) - 34);
    const left = Math.max(8, rect.left + (typeof window !== "undefined" ? window.scrollX : 0));
    badge.style.top = `${top}px`;
    badge.style.left = `${left}px`;
    document.body.appendChild(badge);
    activeBadgeEl = badge;

    badgeTimer = setTimeout(() => {
      removeFloatingBadge();
    }, spotlightDurationMs);
  }

  /**
   * Smoothly scrolls the target DOM node or inline SVG group into view, applies an
   * animated spotlight ring (teal=read, amber=write, coral=irreversible), and shows
   * a floating action badge without disturbing SVG viewBox layout.
   */
  function spotlight(selectorOrElement, opts = {}) {
    const effect = VALID_EFFECTS.has(opts.effect) ? opts.effect : "read";
    const label = String(opts.label || "agent_action");
    const detail = opts.detail ? String(opts.detail) : "";
    const el = resolveElement(selectorOrElement);

    if (!el) {
      return { ok: false, found: false, effect, label };
    }

    // Smoothly scroll into view when supported (guard for Node/stub DOMs)
    if (typeof el.scrollIntoView === "function") {
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
      } catch {
        try {
          el.scrollIntoView();
        } catch {
          // Ignore in stubbed environments
        }
      }
    }

    const svg = isSvgElement(el);
    const baseClass = svg ? "adb-svg-spotlight" : "adb-dom-spotlight";
    const effectClass = `adb-effect-${effect}`;

    if (el.classList && typeof el.classList.add === "function") {
      el.classList.remove("adb-dom-spotlight", "adb-svg-spotlight", "adb-effect-read", "adb-effect-write", "adb-effect-irreversible");
      el.classList.add(baseClass, effectClass);
    }
    if (typeof el.setAttribute === "function") {
      el.setAttribute("data-adb-spotlight", effect);
      el.setAttribute("data-adb-label", label);
    }

    if (activeTimers.has(el)) {
      clearTimeout(activeTimers.get(el));
    }
    const timer = setTimeout(() => {
      if (el.classList && typeof el.classList.remove === "function") {
        el.classList.remove(baseClass, effectClass);
      }
      if (typeof el.removeAttribute === "function") {
        el.removeAttribute("data-adb-spotlight");
        el.removeAttribute("data-adb-label");
      }
      activeTimers.delete(el);
    }, spotlightDurationMs);
    // Do not keep Node test event loops alive for visual spotlight timers
    if (typeof timer?.unref === "function") {
      timer.unref();
    }
    activeTimers.set(el, timer);

    showFloatingBadge(el, label, effect, detail);
    if (typeof badgeTimer?.unref === "function") {
      badgeTimer.unref();
    }

    return { ok: true, found: true, svg, effect, label };
  }

  /**
   * Wrap a standard Open Agentic Web site-actions.js action definition without altering
   * its schema, name, effect, or return contract.
   */
  function wrapAction(actionDef, hooks = {}) {
    if (!actionDef || typeof actionDef.execute !== "function") {
      throw new Error("wrapAction requires an action definition with an execute function.");
    }
    const effect = VALID_EFFECTS.has(actionDef.effect) ? actionDef.effect : "write";
    const toolLabel = `website_${actionDef.name}`;
    const resolveTarget = (args, result) => {
      if (typeof hooks.targetSelector === "function") {
        return hooks.targetSelector(args, result);
      }
      return hooks.targetSelector || null;
    };

    return {
      ...actionDef,
      async execute(args, context) {
        const preSnapshot =
          effect === "write" && typeof hooks.captureSnapshot === "function"
            ? cloneSnapshot(hooks.captureSnapshot(args))
            : undefined;

        const targetBefore = resolveTarget(args, null);
        if (targetBefore && effect === "read") {
          spotlight(targetBefore, { label: toolLabel, effect });
        }

        // Invoke original handler; never swallow thrown errors or alter { ok: false, reason }
        const result = await actionDef.execute(args, context);
        const refused = Boolean(result && typeof result === "object" && result.ok === false);
        const targetAfter = resolveTarget(args, result) || targetBefore;

        if (!refused && targetAfter && effect !== "read") {
          spotlight(targetAfter, { label: toolLabel, effect });
        }

        if (!refused && effect === "write" && typeof hooks.captureSnapshot === "function" && typeof hooks.restoreSnapshot === "function") {
          const postSnapshot = cloneSnapshot(hooks.captureSnapshot(args));
          undoStack.push({
            action: actionDef.name,
            toolLabel,
            effect,
            targetSelector: typeof targetAfter === "string" ? targetAfter : null,
            before: preSnapshot,
            after: postSnapshot,
            restore: hooks.restoreSnapshot,
          });
          while (undoStack.length > maxHistory) {
            undoStack.shift();
          }
          redoStack.length = 0;
        }

        pushAudit({
          action: toolLabel,
          rawAction: actionDef.name,
          effect,
          targetSelector: typeof targetAfter === "string" ? targetAfter : "",
          status: refused ? "refused" : "ok",
          detail: refused ? String(result.reason || "Refused") : "",
        });

        return result;
      },
    };
  }

  /**
   * Restore the previous captured state from the undo stack, spotlight the reverted
   * element, and append a rollback entry to the audit trail.
   */
  function undoLast() {
    if (undoStack.length === 0) {
      return { ok: false, reason: "Nothing to undo." };
    }
    const entry = undoStack.pop();
    entry.restore(cloneSnapshot(entry.before));
    redoStack.push(entry);
    while (redoStack.length > maxHistory) {
      redoStack.shift();
    }
    if (entry.targetSelector) {
      spotlight(entry.targetSelector, {
        label: `undo:${entry.toolLabel}`,
        effect: "write",
        detail: "State reverted",
      });
    }
    pushAudit({
      action: `undo:${entry.toolLabel}`,
      rawAction: entry.action,
      effect: "write",
      targetSelector: entry.targetSelector || "",
      status: "rolled_back",
      detail: "Restored prior state",
    });
    return { ok: true, action: entry.action, restored: cloneSnapshot(entry.before) };
  }

  /**
   * Re-apply the most recently undone state from the redo stack.
   */
  function redoLast() {
    if (redoStack.length === 0) {
      return { ok: false, reason: "Nothing to redo." };
    }
    const entry = redoStack.pop();
    entry.restore(cloneSnapshot(entry.after));
    undoStack.push(entry);
    while (undoStack.length > maxHistory) {
      undoStack.shift();
    }
    if (entry.targetSelector) {
      spotlight(entry.targetSelector, {
        label: `redo:${entry.toolLabel}`,
        effect: "write",
        detail: "State re-applied",
      });
    }
    pushAudit({
      action: `redo:${entry.toolLabel}`,
      rawAction: entry.action,
      effect: "write",
      targetSelector: entry.targetSelector || "",
      status: "reapplied",
      detail: "Re-applied action state",
    });
    return { ok: true, action: entry.action, restored: cloneSnapshot(entry.after) };
  }

  function getAuditLog() {
    return auditLog.map((entry) => ({ ...entry }));
  }

  function getHistoryState() {
    return {
      canUndo: undoStack.length > 0,
      canRedo: redoStack.length > 0,
      undoCount: undoStack.length,
      redoCount: redoStack.length,
      auditCount: auditLog.length,
    };
  }

  /**
   * Record a manual or walkthrough UI action directly into the undo stack & audit log.
   */
  function recordTransition({ action, effect = "write", targetSelector = null, before, after, restore }) {
    const toolLabel = action.startsWith("website_") ? action : `website_${action}`;
    if (effect === "write" && typeof restore === "function") {
      undoStack.push({
        action,
        toolLabel,
        effect,
        targetSelector: typeof targetSelector === "string" ? targetSelector : null,
        before: cloneSnapshot(before),
        after: cloneSnapshot(after),
        restore,
      });
      while (undoStack.length > maxHistory) {
        undoStack.shift();
      }
      redoStack.length = 0;
    }
    pushAudit({
      action: toolLabel,
      rawAction: action,
      effect: VALID_EFFECTS.has(effect) ? effect : "write",
      targetSelector: typeof targetSelector === "string" ? targetSelector : "",
      status: "ok",
      detail: "",
    });
  }

  /**
   * Mount a compact collapsible "Agent Action Inspector & Undo Bar" into containerEl.
   */
  function mountInspector(containerEl) {
    if (!containerEl || typeof document === "undefined") {
      return { unmount() {}, render() {} };
    }

    const wrapper = document.createElement("section");
    wrapper.className = "adb-inspector";
    wrapper.setAttribute("aria-label", "Agent Action Inspector and Undo Bar");

    const header = document.createElement("div");
    header.className = "adb-inspector-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "adb-inspector-title-wrap";
    const title = document.createElement("strong");
    title.className = "adb-inspector-title";
    title.textContent = "Agent Action Inspector";
    const countBadge = document.createElement("span");
    countBadge.className = "adb-count-badge";
    countBadge.textContent = "0";
    titleWrap.append(title, countBadge);

    const controls = document.createElement("div");
    controls.className = "adb-inspector-controls";

    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "adb-btn adb-btn-undo";
    undoBtn.id = "adb-undo-btn";
    undoBtn.textContent = "Undo Last Agent Action";
    undoBtn.addEventListener("click", () => undoLast());

    const redoBtn = document.createElement("button");
    redoBtn.type = "button";
    redoBtn.className = "adb-btn adb-btn-redo";
    redoBtn.id = "adb-redo-btn";
    redoBtn.textContent = "Redo";
    redoBtn.addEventListener("click", () => redoLast());

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "adb-btn adb-btn-toggle";
    toggleBtn.setAttribute("aria-expanded", "true");
    toggleBtn.textContent = "Hide log";

    controls.append(undoBtn, redoBtn, toggleBtn);
    header.append(titleWrap, controls);

    const listWrap = document.createElement("div");
    listWrap.className = "adb-log-wrap";

    let expanded = true;
    toggleBtn.addEventListener("click", () => {
      expanded = !expanded;
      listWrap.hidden = !expanded;
      toggleBtn.setAttribute("aria-expanded", String(expanded));
      toggleBtn.textContent = expanded ? "Hide log" : "Show log";
    });

    wrapper.append(header, listWrap);
    containerEl.replaceChildren(wrapper);

    function render() {
      countBadge.textContent = String(auditLog.length);
      undoBtn.disabled = undoStack.length === 0;
      redoBtn.disabled = redoStack.length === 0;
      undoBtn.textContent = undoStack.length > 0
        ? `Undo Last Agent Action (${undoStack.length})`
        : "Undo Last Agent Action";

      listWrap.replaceChildren();
      if (auditLog.length === 0) {
        const empty = document.createElement("p");
        empty.className = "adb-empty";
        empty.textContent = "No agent actions recorded yet. Every read, write, and irreversible tool call appears here with 1-click Undo.";
        listWrap.appendChild(empty);
        return;
      }

      const ul = document.createElement("ul");
      ul.className = "adb-log-list";
      const recent = [...auditLog].reverse();
      for (const item of recent) {
        const li = document.createElement("li");
        li.className = `adb-log-item adb-status-${item.status}`;

        const meta = document.createElement("div");
        meta.className = "adb-log-meta";

        const badge = document.createElement("span");
        badge.className = `adb-badge adb-effect-${item.effect}`;
        badge.textContent = item.effect;

        const name = document.createElement("code");
        name.className = "adb-log-action";
        name.textContent = item.action;

        const time = document.createElement("span");
        time.className = "adb-log-time";
        time.textContent = formatTime(item.timestamp);

        meta.append(badge, name, time);
        li.appendChild(meta);

        const sub = document.createElement("div");
        sub.className = "adb-log-sub";
        const parts = [];
        if (item.targetSelector) parts.push(`target: ${item.targetSelector}`);
        if (item.origin) parts.push(`origin: ${item.origin}`);
        if (item.detail) parts.push(item.detail);
        sub.textContent = parts.join(" · ");
        li.appendChild(sub);

        ul.appendChild(li);
      }
      listWrap.appendChild(ul);
    }

    const handle = {
      render,
      unmount() {
        mountedInspectors.delete(handle);
        wrapper.remove();
      },
    };
    mountedInspectors.add(handle);
    render();
    return handle;
  }

  return {
    spotlight,
    wrapAction,
    undoLast,
    redoLast,
    getAuditLog,
    getHistoryState,
    recordTransition,
    mountInspector,
  };
}
