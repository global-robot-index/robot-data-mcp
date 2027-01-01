#!/usr/bin/env node
// Read-only MCP server over stdio. No dependencies, no network calls.
"use strict";
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const VERSION = require("./package.json").version;
const EDITION = "2026-12";
const PROTOCOLS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const DOI = "https://doi.org/10.5281/zenodo.25751693";
const SITE = "https://globalrobotindex.com/en";

function parseCsv(file) {
  const text = fs.readFileSync(path.join(__dirname, "data", file), "utf8").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

const stats = parseCsv("robot-statistics-en.csv");
const prices = parseCsv("robot-price-index-2026-12-en.csv");
const num = (v) => (v === "" || v === undefined ? null : Number(v));
const date = stats.find((r) => r.table === "summary" && r.metric === "date" || r.item === "date").value;

function pivot(table) {
  const out = new Map();
  for (const r of stats.filter((x) => x.table === table)) {
    if (!out.has(r.group)) out.set(r.group, { id: r.group, name: r.item });
    out.get(r.group)[r.metric] = num(r.value);
  }
  return [...out.values()];
}
const categories = pivot("category");
const places = { country: pivot("country"), city: pivot("city") };
const ids = categories.map((c) => c.id);

const page = (p, tool) => `${SITE}/${p}${p.includes("?") ? "&" : "?"}utm_source=mcp&utm_medium=referral&utm_campaign=robot_data_jan27&utm_content=${tool}`;
const source = (p, tool) => ({
  credit: "Global Robot Index, Robot Statistics, edition " + EDITION + ", CC BY 4.0",
  snapshot_date: date, doi: DOI, current_figures: page(p, tool),
});

function category(id) {
  const c = categories.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown category "${id}". Use one of: ${ids.join(", ")}`);
  return c;
}

const categoryInput = { type: "string", enum: ids, description: "Category id" };
const tools = {
  list_robot_categories: {
    title: "List robot categories",
    description: "List the robot and component categories with the number of models and makers in the catalogue. Use it first to find a category id.",
    input: { type: "object", properties: {}, additionalProperties: false },
    run: () => ({
      totals: Object.fromEntries(stats.filter((r) => r.table === "summary" && r.metric === "count").map((r) => [r.item || r.group, num(r.value)])),
      categories,
      note: "Counts of catalogue listings, not sales or market share.",
      source: source("statistics", "list_robot_categories"),
    }),
  },
  get_typical_specifications: {
    title: "Typical specifications",
    description: "Get the minimum, quartiles, median and maximum of published specifications, such as payload, reach, runtime or repeatability, for one category. Each figure comes with the number of models behind it.",
    input: { type: "object", properties: { category: categoryInput }, required: ["category"], additionalProperties: false },
    run: ({ category: id }) => {
      const c = category(id), specs = {};
      for (const r of stats.filter((x) => x.table === "specification" && x.group === id)) {
        specs[r.item] = specs[r.item] || { unit: r.unit, models_with_this_figure: num(r.count) };
        specs[r.item][r.metric] = num(r.value);
      }
      return {
        category: c, specifications: specs,
        note: Object.keys(specs).length
          ? "Figures are as published by makers, not measured. Each specification covers a different set of models, so the medians do not describe one robot."
          : "This edition has no specification summary for this category.",
        source: source(`robots?cat=${id}`, "get_typical_specifications"),
      };
    },
  },
  get_shop_prices: {
    title: "Shop prices",
    description: "Get recorded online shop prices in US dollars: median starting price, lowest, highest, and how many models have a price at all. Leave out the category to compare all of them.",
    input: { type: "object", properties: { category: categoryInput }, additionalProperties: false },
    run: ({ category: id } = {}) => {
      if (id) category(id);
      const rows = prices.filter((r) => !id || r.category === id).map((r) => ({
        category: r.category, name: r.category_name, models_with_price: num(r.models_with_price), models_listed: num(r.models_listed),
        price_coverage_percent: Math.round((1000 * r.models_with_price) / r.models_listed) / 10,
        median_starting_price_usd: num(r.median_starting_price_usd), lowest_usd: num(r.lowest_usd), highest_usd: num(r.highest_usd),
      }));
      return {
        prices: rows,
        note: rows.length
          ? "Shop prices only. A missing price means none was recorded, not that the maker refuses to publish one. Delivery, tools, installation and training may cost extra."
          : "This edition has no shop price summary for this category.",
        source: source("price-index", "get_shop_prices"),
      };
    },
  },
  get_makers_by_place: {
    title: "Robot makers by place",
    description: "Count robot and component makers, and their listed models, by country or by city. Cities are those with the most makers.",
    input: { type: "object", properties: { level: { type: "string", enum: ["country", "city"], description: "Group by country or by city" } }, required: ["level"], additionalProperties: false },
    run: ({ level }) => {
      if (!places[level]) throw new Error('level must be "country" or "city"');
      return {
        places: [...places[level]].sort((a, b) => b.manufacturers - a.manufacturers),
        note: "Shows where listed makers are based. Chinese makers are covered in more depth, so this is not a ranking of national industries.",
        source: source("atlas", "get_makers_by_place"),
      };
    },
  },
};

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function handle(msg) {
  const { method, params = {} } = msg;
  if (method === "initialize") {
    return {
      protocolVersion: PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0],
      capabilities: { tools: {} },
      serverInfo: { name: "robot-data-mcp", title: "Global Robot Index statistics", version: VERSION },
      instructions: `Aggregate robot statistics as of ${date}. Give the sample size with any median and credit the source returned by each tool. There are no specifications of individual robots here.`,
    };
  }
  if (method === "ping") return {};
  if (method === "tools/list") {
    return { tools: Object.entries(tools).map(([name, t]) => ({ name, title: t.title, description: t.description, inputSchema: t.input, annotations: { title: t.title, ...readOnly } })) };
  }
  if (method === "tools/call") {
    if (!Object.hasOwn(tools, params.name)) throw Object.assign(new Error(`Unknown tool: ${params.name}`), { code: -32602 });
    try {
      return { content: [{ type: "text", text: JSON.stringify(tools[params.name].run(params.arguments || {}), null, 2) }] };
    } catch (error) {
      return { content: [{ type: "text", text: error.message }], isError: true };
    }
  }
  throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
}

const send = (message) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n");

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: "Parse error" } }); }
  if (!msg || typeof msg !== "object" || msg.id === undefined || !msg.method) return;
  try { send({ id: msg.id, result: handle(msg) }); }
  catch (error) { send({ id: msg.id, error: { code: error.code || -32603, message: error.message } }); }
});
