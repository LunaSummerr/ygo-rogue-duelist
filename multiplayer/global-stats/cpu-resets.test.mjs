// Tier-move resets of CPU Stats (user, 2026-12-27): only the moved opponent's counts in that tier go, once per id, in one
// write with the marker; other opponents, other tiers and the totals stay.
import assert from "node:assert/strict";
import { GlobalStats } from "./worker.mjs";
const rows = new Map([
  ["migration:aggregate-v2", { baseline: "kept" }],
  ["migration:cpu-seed-v1", { duels: 1 }],
  ["migration:cpu-foreign-v1", { duels: 0 }],
  ["total", { since: "x", runs: 5, duels: 9 }],
  [
    "cpu:t2",
    {
      since: "s",
      counts: { "39:0:w": 2, "39:4:l": 5, "390:1:l": 3, "3:0:w": 1 },
    },
  ],
  ["cpu:t1", { since: "s", counts: { "39:0:w": 8 } }],
]);
let puts = 0;
const storage = {
  get: async (k) => structuredClone(rows.get(k)),
  put: async (o) => {
    puts++;
    for (const [k, v] of Object.entries(o)) rows.set(k, structuredClone(v));
  },
  transaction: (fn) => fn(storage),
};
const resets = [{ id: "test:39:t2", opponent: 39, tier: 2 }];
const start = (list) =>
  new GlobalStats(
    { storage, blockConcurrencyWhile: (fn) => fn() },
    {},
    null,
    null,
    list,
  ).ready;
await start(resets);
assert.deepEqual(
  rows.get("cpu:t2").counts,
  { "390:1:l": 3, "3:0:w": 1 },
  "opponent 39 gone from Tier 2; 390 (same digits first) and 3 kept",
);
assert.deepEqual(rows.get("cpu:t1").counts, { "39:0:w": 8 }, "other tier kept");
assert.equal(rows.get("migration:cpu-resets").lastDuels, 7);
assert.deepEqual(rows.get("migration:cpu-resets").ids, ["test:39:t2"]);
assert.deepEqual(rows.get("total"), { since: "x", runs: 5, duels: 9 });
assert.equal(puts, 1, "counts and marker in one write");
// A restart or later deploy never resets the same id again.
rows.get("cpu:t2").counts["39:0:w"] = 4;
await start(resets);
assert.equal(rows.get("cpu:t2").counts["39:0:w"], 4, "done once only");
assert.equal(puts, 1, "nothing written on restart");
// A new id is done on the next start, the old one kept in the list.
await start([...resets, { id: "test:39:t1", opponent: 39, tier: 1 }]);
assert.deepEqual(rows.get("cpu:t1").counts, {});
assert.deepEqual(rows.get("migration:cpu-resets").ids, [
  "test:39:t2",
  "test:39:t1",
]);
console.log("cpu-resets ok");
