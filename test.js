"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { spawnSync } = require("node:child_process");

function run(...messages) {
  const input = messages.map((m, i) => JSON.stringify({ jsonrpc: "2.0", id: i + 1, ...m })).join("\n") + "\n";
  const out = spawnSync(process.execPath, [__dirname + "/server.js"], { input, encoding: "utf8" });
  assert.strictEqual(out.stderr, "");
  return out.stdout.trim().split("\n").map(JSON.parse);
}
const call = (name, args) => JSON.parse(run({ method: "tools/call", params: { name, arguments: args } })[0].result.content[0].text);

test("initialize and list tools", () => {
  const [init, list] = run({ method: "initialize", params: { protocolVersion: "2025-06-18" } }, { method: "tools/list" });
  assert.strictEqual(init.result.protocolVersion, "2025-06-18");
  assert.strictEqual(list.result.tools.length, 4);
});

test("totals and categories match the archive", () => {
  const r = call("list_robot_categories");
  assert.strictEqual(r.source.snapshot_date, "2026-12-29");
  assert.strictEqual(r.totals.robot_models, 3220);
  assert.strictEqual(r.categories.length, 18);
  assert.deepStrictEqual(r.categories.find((c) => c.id === "medical"), { id: "medical", name: "Medical, surgical & rehab robots", models: 22, manufacturers: 14 });
});

test("specifications carry their sample size", () => {
  const { payload_kg } = call("get_typical_specifications", { category: "cobot" }).specifications;
  assert.strictEqual(payload_kg.median, 7);
  assert.strictEqual(payload_kg.models_with_this_figure, 261);
});

test("prices", () => {
  const [humanoid] = call("get_shop_prices", { category: "humanoid" }).prices;
  assert.strictEqual(humanoid.models_with_price, 8);
  assert.strictEqual(humanoid.median_starting_price_usd, 15000);
  assert.strictEqual(call("get_shop_prices").prices.length, 10);
  assert.deepStrictEqual(call("get_shop_prices", { category: "medical" }).prices, []);
});

test("makers by place", () => {
  assert.strictEqual(call("get_makers_by_place", { level: "city" }).places[0].manufacturers, 97);
});

test("errors", () => {
  const [bad, tool, method] = run(
    { method: "tools/call", params: { name: "get_shop_prices", arguments: { category: "car" } } },
    { method: "tools/call", params: { name: "nope" } }, { method: "nope" });
  assert.strictEqual(bad.result.isError, true);
  assert.strictEqual(tool.error.code, -32602);
  assert.strictEqual(method.error.code, -32601);
});
