import { test, before, after } from "node:test";
import assert from "node:assert";
import { server } from "../server.mjs";

let base;
before(async () => { delete process.env.CLOTHSY_API_KEY;
  await new Promise((r) => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}`; });
after(() => server.close());

test("health reports honest mock mode", async () => {
  const h = await (await fetch(base + "/api/health")).json();
  assert.equal(h.mode, "mock"); assert.match(h.note, /NOT AI/); });
test("catalogue serves garment illustrations", async () => {
  const { items } = await (await fetch(base + "/api/catalog")).json();
  assert.equal(items.length, 6);
  const img = await fetch(base + items[0].image);
  assert.equal(img.status, 200); assert.equal(img.headers.get("content-type"), "image/png"); });
test("batch without consent is refused", async () => {
  const r = await fetch(base + "/api/tryons/batch", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ garmentIds: ["denim-jacket"] }) });
  assert.equal(r.status, 403); });
test("mock batch ranks by fit and labels previews as not-AI", async () => {
  const r = await fetch(base + "/api/tryons/batch", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consent: true, garmentIds: ["linen-dress", "denim-jacket"],
      usualSize: "M", bodyChestCm: 94, bodyWaistCm: 78 }) });
  const d = await r.json();
  assert.equal(d.mode, "mock"); assert.match(d.note, /not AI try-ons/);
  assert.equal(d.looks[0].garment.id, "denim-jacket"); // M + perfect ease beats S dress
  assert.ok(d.looks[0].fit.score > d.looks[1].fit.score); });
test("seller custom piece joins the batch, junk is sanitised", async () => {
  const r = await fetch(base + "/api/tryons/batch", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ consent: true, garmentIds: [], usualSize: "M",
      customGarments: [{ title: "<script>x</script>Vintage tee", size: "M", priceIdr: 75000, chestCm: 102,
                         imageUrl: "javascript:alert(1)" }] }) });
  const d = await r.json();
  assert.equal(d.looks.length, 1);
  assert.ok(!d.looks[0].garment.title.includes("<"));
  assert.equal(d.looks[0].garment.imageUrl, null); });
test("non-image upload rejected", async () => {
  const r = await fetch(base + "/api/images", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "hi" });
  assert.equal(r.status, 400); });
