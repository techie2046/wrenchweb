// Pure domain inventory & Repair Cafe schedule for ToolCoop (safe in both page and bridge frame).

export const TOOL_INVENTORY = [
  {
    toolId: "TL-TORX-SET",
    name: "Security Torx T10–T30 Driver Set",
    category: "Fasteners",
    depositUsd: 0,
    branch: "Northside Tool Annex",
    available: { saturday: true, sunday: true },
    notes: "Includes magnetic T15, T20, T25 long-reach shafts for appliance chassis panels.",
  },
  {
    toolId: "TL-DMM-600",
    name: "True-RMS Digital Multimeter (CAT III 600V)",
    category: "Electrical Diagnostics",
    depositUsd: 0,
    branch: "Northside Tool Annex",
    available: { saturday: true, sunday: true },
    notes: "Auto-ranging ohms, continuity buzzer, and AC/DC voltage with shrouded test leads.",
  },
  {
    toolId: "TL-CLAMP-PL",
    name: "Spring Hose-Clamp Pliers",
    category: "Plumbing & Hoses",
    depositUsd: 0,
    branch: "Northside Tool Annex",
    available: { saturday: true, sunday: false },
    notes: "Locking ratchet jaws for washing machine drain and inlet hose spring clamps.",
  },
  {
    toolId: "TL-GASKET-PK",
    name: "Silicone Pick & Seal Extraction Kit",
    category: "Seals & Gaskets",
    depositUsd: 0,
    branch: "East End Workshop",
    available: { saturday: true, sunday: true },
    notes: "Non-marring angled picks for espresso grouphead gaskets and O-rings.",
  },
  {
    toolId: "TL-SOCKET-10",
    name: "Deep Metric Socket Set (6mm–19mm)",
    category: "Mechanical",
    depositUsd: 0,
    branch: "Northside Tool Annex",
    available: { saturday: true, sunday: true },
    notes: "3/8-inch drive deep sockets for heater flange nuts, pulleys, and boiler fittings.",
  },
  {
    toolId: "TL-INSUL-TEST",
    name: "Insulation Continuity Tester (500V)",
    category: "Electrical Diagnostics",
    depositUsd: 0,
    branch: "East End Workshop",
    available: { saturday: false, sunday: true },
    notes: "Verifies >2 MΩ earth insulation on heating elements and motor windings.",
  },
  {
    toolId: "TL-HEX-BALL",
    name: "Metric Ball-End Hex Key Set",
    category: "Fasteners",
    depositUsd: 0,
    branch: "East End Workshop",
    available: { saturday: true, sunday: true },
    notes: "1.5mm–10mm L-keys for espresso chassis screws and steam valve assemblies.",
  },
  {
    toolId: "TL-SOLDER-60",
    name: "Temperature-Controlled Soldering & Crimp Kit",
    category: "Electronics",
    depositUsd: 0,
    branch: "Northside Tool Annex",
    available: { saturday: true, sunday: true },
    notes: "Includes high-temp 6.3mm spade terminal crimper and fiberglass sleeving.",
  },
];

export const REPAIR_CAFE_SLOTS = [
  {
    slotId: "RC-SAT-AM",
    day: "saturday",
    window: "Saturday 09:30–12:30",
    specialty: "Appliances",
    branch: "Northside Tool Annex",
    openBenches: 3,
    leadVolunteer: "Maya (Major Appliances)",
  },
  {
    slotId: "RC-SAT-PM",
    day: "saturday",
    window: "Saturday 13:30–16:30",
    specialty: "Small Espresso & Electronics",
    branch: "East End Workshop",
    openBenches: 2,
    leadVolunteer: "Devon (Espresso & Thermal)",
  },
  {
    slotId: "RC-SUN-AM",
    day: "sunday",
    window: "Sunday 10:00–13:00",
    specialty: "Appliances",
    branch: "Northside Tool Annex",
    openBenches: 4,
    leadVolunteer: "Priya (Motors & Plumbing)",
  },
  {
    slotId: "RC-SUN-PM",
    day: "sunday",
    window: "Sunday 14:00–17:00",
    specialty: "Small Espresso & Electronics",
    branch: "East End Workshop",
    openBenches: 1,
    leadVolunteer: "Carlos (Espresso & Wiring)",
  },
];

export const ALL_TOOL_IDS = TOOL_INVENTORY.map((t) => t.toolId);

export function checkToolsForDay({ tools = [], day = "saturday" } = {}) {
  const normalizedDay = String(day || "saturday").trim().toLowerCase();
  if (normalizedDay !== "saturday" && normalizedDay !== "sunday") {
    return { ok: false, reason: 'Day must be "saturday" or "sunday".', field: "day" };
  }
  const queries = Array.isArray(tools) ? tools : [tools];
  const cleanQueries = queries.map((q) => String(q || "").trim()).filter(Boolean);
  if (cleanQueries.length === 0) {
    return {
      ok: true,
      day: normalizedDay,
      results: TOOL_INVENTORY.map((t) => ({
        toolId: t.toolId,
        name: t.name,
        branch: t.branch,
        depositFormatted: `$${t.depositUsd} (free for members)`,
        availableOnDay: Boolean(t.available[normalizedDay]),
      })),
    };
  }

  const results = cleanQueries.map((q) => {
    const lower = q.toLowerCase();
    const tokens = lower.split(/\s+/).filter((w) => w.length > 1);
    const match = TOOL_INVENTORY.find((t) => {
      if (t.toolId.toLowerCase() === lower) return true;
      const hay = `${t.toolId} ${t.name} ${t.category} ${t.notes}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    if (!match) {
      return { requested: q, matched: false, availableOnDay: false, note: "No matching tool in ToolCoop catalog." };
    }
    return {
      requested: q,
      matched: true,
      toolId: match.toolId,
      name: match.name,
      branch: match.branch,
      depositFormatted: `$${match.depositUsd} (free for members)`,
      availableOnDay: Boolean(match.available[normalizedDay]),
      notes: match.notes,
    };
  });

  return {
    ok: true,
    day: normalizedDay,
    results,
  };
}

export function filterRepairCafeSlots({ day, specialty } = {}) {
  const cleanDay = String(day || "").trim().toLowerCase();
  const cleanSpec = String(specialty || "").trim().toLowerCase();
  const slots = REPAIR_CAFE_SLOTS.filter((slot) => {
    if (cleanDay && slot.day !== cleanDay) return false;
    if (cleanSpec && !slot.specialty.toLowerCase().includes(cleanSpec)) return false;
    return true;
  }).map((s) => ({ ...s }));
  return {
    ok: true,
    count: slots.length,
    slots,
  };
}
