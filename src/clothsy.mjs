// Clothsy AI try-on client (server-side only - the key never reaches a browser).
// Docs: https://clothsyai.fabricvton.com/docs/api/
//   Base https://api.clothsyai.fabricvton.com/api/v1, Bearer auth.
//   POST /images   multipart/form-data, single field `file` (JPEG/PNG <=4MB)
//                  -> { id: "img_...", expiresAt }  (free, id valid 24h)
//   POST /tryons   JSON { personImageId|personImageUrl,
//                         garmentImageId|garmentImageUrl, title, consent:true }
//                  + Idempotency-Key header (8-128 chars) -> 202 { id, status }
//   GET  /tryons/{id}  poll every 2-3s -> { status, resultUrl, message? }
//   GET  /account  credits left. 1 credit per finished try-on, failures refunded.
// Without CLOTHSY_API_KEY the app runs in explicit MOCK mode (labelled in UI
// and in every result) so the full experience can be judged offline; mock
// results are never presented as AI output.
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const BASE = () => process.env.CLOTHSY_BASE_URL || "https://api.clothsyai.fabricvton.com/api/v1";
export const liveMode = () => Boolean(process.env.CLOTHSY_API_KEY);
let fetchImpl = (...a) => fetch(...a);
export const _setFetchForTests = (f) => { fetchImpl = f; };

const FRIENDLY = {
  PERSON_PHOTO_REJECTED: "Use a clear photo of exactly one adult, ideally full-length facing the camera.",
  IMAGE_REJECTED: "That image cannot be used for a try-on - try a different photo.",
  GARMENT_REJECTED: "This item is not available for virtual try-on.",
  INSUFFICIENT_CREDITS: "No try-on credits left on this account.",
  CONSENT_REQUIRED: "Consent is required before a photo can be processed.",
  INVALID_IMAGE_ID: "The uploaded photo expired (ids last 24h) - upload it again.",
  IMAGE_TOO_LARGE: "Image is over 4 MB - it is resized in the browser, so try again.",
  UNSUPPORTED_IMAGE: "Only JPEG or PNG images are accepted.",
  RATE_LIMITED: "Too many requests right now - wait a moment and retry.",
  INVALID_API_KEY: "The server API key is missing or invalid.",
};
export const friendlyError = (code, fallback) => FRIENDLY[code] || fallback || "Try-on failed - your credit was refunded.";

async function call(path, opts = {}, { retries = 2 } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetchImpl(BASE() + path, {
        ...opts,
        headers: { Authorization: `Bearer ${process.env.CLOTHSY_API_KEY}`, ...(opts.headers || {}) },
      });
      const body = await res.json().catch(() => ({}));
      if (res.ok) return body;
      const err = new Error(friendlyError(body.code, body.error || `Clothsy HTTP ${res.status}`));
      err.status = res.status; err.code = body.code || "UNKNOWN";
      err.retryAfter = Number(res.headers?.get?.("retry-after")) || null;
      // Docs: retry 429/500/502/503 with the SAME Idempotency-Key (opts is
      // reused verbatim, so a retry can never double-charge). Never retry
      // 400/401/402/403/413/422 unchanged.
      if (![429, 500, 502, 503].includes(res.status) || attempt === retries) throw err;
      lastErr = err;
      await new Promise((r) => setTimeout(r, Math.min((err.retryAfter || 2 ** attempt) * 1000, 8000)));
    } catch (e) {
      if (e.code && e.code !== "UNKNOWN") throw e;
      lastErr = e; // network error: safe to retry, idempotency key unchanged
      if (attempt === retries) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
  throw lastErr;
}

export async function credits() {
  if (!liveMode()) return { credits: null, mode: "mock" };
  const a = await call("/account", {}, { retries: 1 });
  return { credits: a.credits ?? a.balance ?? a.creditsLeft ?? null, mode: "live" };
}

// Upload an image once; the id is reusable for 24h across try-ons (free).
export async function uploadImage(bytes, contentType = "image/jpeg", filename = "photo.jpg") {
  if (!liveMode()) return { id: `img_mock_${randomUUID()}`, expiresAt: new Date(Date.now() + 864e5).toISOString(), mode: "mock" };
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: contentType }), filename);
  return call("/images", { method: "POST", body: form });
}
export const uploadPerson = uploadImage;

// Garment ids are cached by content hash until 1h before their 24h expiry,
// so a batch (and repeat shoppers) never re-uploads the same garment.
const garmentCache = new Map();
export async function garmentImageId(garment) {
  if (garment.garmentImageId) return garment.garmentImageId; // seller upload
  if (!garment.imagePath) return null;
  const bytes = await readFile(new URL("../" + garment.imagePath, import.meta.url));
  const hash = createHash("sha256").update(bytes).digest("hex");
  const hit = garmentCache.get(hash);
  if (hit && hit.expiresAt - Date.now() > 3600e3) return hit.id;
  const up = await uploadImage(bytes, "image/png", garment.id + ".png");
  garmentCache.set(hash, { id: up.id, expiresAt: Date.parse(up.expiresAt) || Date.now() + 864e5 });
  return up.id;
}

export async function createTryOn({ personImageId, personImageUrl, garment, consent, requestId }) {
  if (consent !== true) { const e = new Error(friendlyError("CONSENT_REQUIRED")); e.code = "CONSENT_REQUIRED"; e.status = 403; throw e; }
  if (!liveMode()) {
    return { id: `mock_${randomUUID()}`, status: "success", mode: "mock",
      resultUrl: `/api/mock-result.svg?t=${encodeURIComponent(garment.title)}&c=${encodeURIComponent(garment.color || "#888")}` };
  }
  const payload = { title: String(garment.title).slice(0, 120), consent: true };
  if (personImageId && !personImageId.startsWith("img_mock_")) payload.personImageId = personImageId;
  else if (personImageUrl) payload.personImageUrl = personImageUrl;
  else { const e = new Error("Upload your photo first."); e.code = "NO_PERSON_IMAGE"; e.status = 400; throw e; }
  const gid = await garmentImageId(garment).catch(() => null);
  if (gid && !gid.startsWith("img_mock_")) payload.garmentImageId = gid;
  else if (garment.imageUrl) payload.garmentImageUrl = garment.imageUrl;
  else { const e = new Error(`Garment "${garment.title}" has no usable image for live mode.`); e.code = "NO_GARMENT_IMAGE"; e.status = 400; throw e; }
  const idem = /^[A-Za-z0-9_-]{8,128}$/.test(requestId || "") ? requestId : randomUUID();
  return call("/tryons", { method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": idem },
    body: JSON.stringify(payload) });
}

export async function pollTryOn(id, { tries = 40, delayMs = 2500 } = {}) {
  if (!liveMode() || id.startsWith("mock_")) return { id, status: "success", mode: "mock" };
  for (let i = 0; i < tries; i++) {
    const t = await call(`/tryons/${encodeURIComponent(id)}`, {}, { retries: 1 });
    if (t.status === "success" || t.status === "failed") return t; // failed => credit auto-refunded
    await new Promise((r) => setTimeout(r, delayMs)); // docs: poll every 2-3s
  }
  return { id, status: "pending", message: "Still processing - check again in a minute." };
}
