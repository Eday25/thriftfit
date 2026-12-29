import { test } from "node:test";
import assert from "node:assert";
import { uploadImage, createTryOn, pollTryOn, friendlyError, _setFetchForTests } from "../src/clothsy.mjs";

const garment = { id: "denim-jacket", title: "Cropped denim jacket", color: "#3b6ea5", imagePath: "public/garments/denim-jacket.png" };

test("mock mode is explicit and labelled", async () => {
  delete process.env.CLOTHSY_API_KEY;
  const up = await uploadImage(Buffer.from("x"), "image/jpeg");
  assert.match(up.id, /^img_mock_/);
  const t = await createTryOn({ personImageId: up.id, garment, consent: true });
  assert.equal(t.mode, "mock"); assert.match(t.resultUrl, /mock-result/);
});
test("consent is a hard gate", async () => {
  await assert.rejects(createTryOn({ garment, consent: false }), /Consent/);
});
test("live upload uses multipart field `file` (docs contract)", async () => {
  process.env.CLOTHSY_API_KEY = "test-key";
  let seen;
  _setFetchForTests(async (url, opts) => { seen = { url, opts };
    return { ok: true, status: 200, headers: { get: () => null },
             json: async () => ({ id: "img_abc", expiresAt: new Date(Date.now() + 864e5).toISOString() }) }; });
  const up = await uploadImage(Buffer.from([1, 2, 3]), "image/jpeg", "person.jpg");
  assert.equal(up.id, "img_abc");
  assert.match(seen.url, /\/api\/v1\/images$/);
  assert.ok(seen.opts.body instanceof FormData);
  assert.ok(seen.opts.body.get("file") instanceof Blob);
  assert.equal(seen.opts.headers.Authorization, "Bearer test-key");
  delete process.env.CLOTHSY_API_KEY;
});
test("live try-on: garment uploaded once, payload + idempotency correct, poll to success", async () => {
  process.env.CLOTHSY_API_KEY = "test-key";
  const calls = [];
  _setFetchForTests(async (url, opts = {}) => { calls.push({ url, opts });
    const ok = (body) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => body });
    if (url.endsWith("/images")) return ok({ id: "img_garment", expiresAt: new Date(Date.now() + 864e5).toISOString() });
    if (url.endsWith("/tryons")) return ok({ id: "t1", status: "pending" });
    if (url.endsWith("/tryons/t1")) return ok({ id: "t1", status: "success", resultUrl: "https://example.test/r.jpg" });
    throw new Error("unexpected " + url); });
  const started = await createTryOn({ personImageId: "img_person", garment, consent: true, requestId: "req-12345678" });
  const done = await pollTryOn(started.id, { delayMs: 1 });
  assert.equal(done.status, "success");
  const post = calls.find((c) => c.url.endsWith("/tryons"));
  const payload = JSON.parse(post.opts.body);
  assert.equal(payload.personImageId, "img_person");
  assert.equal(payload.garmentImageId, "img_garment");
  assert.equal(payload.title, "Cropped denim jacket");
  assert.equal(payload.consent, true);
  assert.equal(post.opts.headers["Idempotency-Key"], "req-12345678");
  delete process.env.CLOTHSY_API_KEY;
});
test("422 is not retried and maps to friendly guidance", async () => {
  process.env.CLOTHSY_API_KEY = "test-key";
  let n = 0;
  _setFetchForTests(async () => { n++;
    return { ok: false, status: 422, headers: { get: () => null },
             json: async () => ({ error: "nope", code: "PERSON_PHOTO_REJECTED" }) }; });
  await assert.rejects(uploadImage(Buffer.from("x")), /exactly one adult/);
  assert.equal(n, 1);
  delete process.env.CLOTHSY_API_KEY;
});
test("friendly errors cover the documented codes", () => {
  for (const code of ["PERSON_PHOTO_REJECTED","INSUFFICIENT_CREDITS","CONSENT_REQUIRED","RATE_LIMITED","INVALID_IMAGE_ID"])
    assert.ok(friendlyError(code).length > 10, code);
});
