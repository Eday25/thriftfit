import { test } from "node:test";
import assert from "node:assert";
import { fitVerdict, planBatch, rankLooks, impactSummary } from "../src/fit.mjs";

test("same size = low risk", () => { const v = fitVerdict({ usualSize: "M", garmentSize: "M" }); assert.ok(v.score >= 90 && v.risk === "low"); });
test("two sizes down = high risk", () => { assert.equal(fitVerdict({ usualSize: "L", garmentSize: "S" }).risk, "high"); });
test("relaxed preference rewards sizing up", () => {
  assert.ok(fitVerdict({ usualSize: "M", garmentSize: "L", fitPref: "relaxed" }).score >
            fitVerdict({ usualSize: "M", garmentSize: "L", fitPref: "slim" }).score); });
test("measurements outweigh a misleading label", () => {
  // Label says S (scary for an M shopper) but chest ease is perfect.
  const v = fitVerdict({ usualSize: "M", garmentSize: "S", bodyChestCm: 94, garment: { chestCm: 104 } });
  assert.ok(v.score >= 75, `score ${v.score}`); assert.match(v.reasons.join(" "), /\+10 cm ease/); });
test("garment smaller than body = high risk", () => {
  const v = fitVerdict({ usualSize: "M", garmentSize: "M", bodyWaistCm: 90, garment: { waistCm: 72 } });
  assert.equal(v.risk, "high"); });
test("no data = unknown, tells shopper to ask seller", () => {
  const v = fitVerdict({}); assert.equal(v.score, null); assert.match(v.reasons[0], /ask the seller/i); });
test("credit reserve is never spent", () => { assert.deepEqual(planBatch(6, 23, 20), { allowed: 3, deferred: 3, spendable: 3 }); });
test("batch capped at API 12/min", () => { assert.equal(planBatch(30, 100, 0).allowed, 12); });
test("rank by fit score", () => { assert.equal(rankLooks([{ fit: { score: 40 } }, { fit: { score: 90 } }])[0].fit.score, 90); });
test("impact summary totals + honest note", () => {
  const s = impactSummary([{ garment: { priceIdr: 100000, co2KgSaved: 5.25 } }, { garment: { priceIdr: 50000, co2KgSaved: 4.6 } }]);
  assert.equal(s.totalIdr, 150000); assert.equal(s.co2KgSaved, 9.9); assert.match(s.note, /estimate/i); });
