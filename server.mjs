import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { CATALOG } from "./src/catalog.mjs";
import { fitVerdict, rankLooks, planBatch, impactSummary } from "./src/fit.mjs";
import { liveMode, credits, uploadImage, createTryOn, pollTryOn } from "./src/clothsy.mjs";

const PORT = process.env.PORT || 8788;
const json = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "X-Content-Type-Options": "nosniff" }); res.end(JSON.stringify(obj)); };
const readBody = (req, limit = 5e6) => new Promise((ok, bad) => {
  const chunks = []; let n = 0;
  req.on("data", (c) => { n += c.length; if (n > limit) { bad(Object.assign(new Error("Too large (max 4 MB image)"), { status: 413, code: "IMAGE_TOO_LARGE" })); req.destroy(); } else chunks.push(c); });
  req.on("end", () => ok(Buffer.concat(chunks))); req.on("error", bad);
});
const clean = (s, max = 80) => String(s || "").replace(/[<>&"]/g, "").slice(0, max).trim();
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

const mockSvg = (q) => {
  const c = /^#[0-9a-f]{6}$/i.test(q.get("c") || "") ? q.get("c") : "#888888";
  const t = clean(q.get("t") || "Garment", 40);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#f3ede4"/><circle cx="300" cy="180" r="70" fill="#d9b48f"/><path d="M190 300 Q300 240 410 300 L450 640 Q300 690 150 640 Z" fill="${c}"/><text x="300" y="720" font-family="sans-serif" font-size="25" text-anchor="middle" fill="#333">${t}</text><text x="300" y="755" font-family="sans-serif" font-size="17" text-anchor="middle" fill="#a33">DEMO PREVIEW - not an AI try-on</text><text x="300" y="780" font-family="sans-serif" font-size="15" text-anchor="middle" fill="#666">Add CLOTHSY_API_KEY for the real Clothsy result</text></svg>`;
};

// A seller-added piece (Seller panel) is validated and normalised server-side.
function customGarment(raw) {
  if (!raw || typeof raw !== "object") return null;
  const title = clean(raw.title, 120); if (!title) return null;
  return { id: "seller-" + (clean(raw.id, 40) || "piece"), title,
    size: clean(raw.size, 6).toUpperCase() || "M",
    priceIdr: num(raw.priceIdr, 0, 1e9) || 0,
    condition: ["like-new", "good", "worn"].includes(raw.condition) ? raw.condition : "good",
    color: /^#[0-9a-f]{6}$/i.test(raw.color || "") ? raw.color : "#7a4a21",
    seller: clean(raw.seller, 60) || "Independent seller",
    category: "seller", occasions: ["casual"],
    chestCm: num(raw.chestCm, 40, 250), waistCm: num(raw.waistCm, 40, 250), lengthCm: num(raw.lengthCm, 20, 250),
    co2KgSaved: 5.0, imagePath: null,
    imageUrl: /^https:\/\//.test(raw.imageUrl || "") ? raw.imageUrl : null,
    garmentImageId: /^img_[A-Za-z0-9._-]{4,600}$/.test(raw.garmentImageId || "") ? raw.garmentImageId : null };
}

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  try {
    if (url.pathname === "/") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Content-Type-Options": "nosniff" }); return res.end(await readFile(new URL("./public/index.html", import.meta.url))); }
    const gm = url.pathname.match(/^\/garments\/([a-z0-9-]+)\.png$/);
    if (gm && CATALOG.some((g) => g.id === gm[1])) { res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" }); return res.end(await readFile(new URL(`./public/garments/${gm[1]}.png`, import.meta.url))); }
    if (url.pathname === "/api/health") return json(res, 200, { ok: true, mode: liveMode() ? "live" : "mock",
      note: liveMode() ? "Clothsy AI API connected (key stays server-side)." : "Mock mode: demo previews are labelled and are NOT AI try-ons. Set CLOTHSY_API_KEY for live results." });
    if (url.pathname === "/api/catalog") return json(res, 200, { items: CATALOG.map(({ imagePath, ...g }) => ({ ...g, image: `/garments/${g.id}.png` })) });
    if (url.pathname === "/api/credits") return json(res, 200, await credits());
    if (url.pathname === "/api/mock-result.svg") { res.writeHead(200, { "Content-Type": "image/svg+xml" }); return res.end(mockSvg(url.searchParams)); }
    if (url.pathname === "/api/images" && req.method === "POST") {
      const ct = (req.headers["content-type"] || "").split(";")[0];
      if (!["image/jpeg", "image/png"].includes(ct)) return json(res, 400, { error: "Only JPEG or PNG images are accepted.", code: "UNSUPPORTED_IMAGE" });
      const bytes = await readBody(req);
      if (!bytes.length) return json(res, 400, { error: "Empty image" });
      const kind = url.searchParams.get("kind") === "garment" ? "garment" : "person";
      return json(res, 201, await uploadImage(bytes, ct, kind + (ct === "image/png" ? ".png" : ".jpg")));
    }
    if (url.pathname === "/api/tryons/batch" && req.method === "POST") {
      const b = JSON.parse((await readBody(req, 1e6)).toString() || "{}");
      if (b.consent !== true) return json(res, 403, { error: "Consent required: adult photo, permission confirmed.", code: "CONSENT_REQUIRED" });
      const items = [...(b.garmentIds || []).map((id) => CATALOG.find((g) => g.id === id)).filter(Boolean),
                     ...(Array.isArray(b.customGarments) ? b.customGarments.map(customGarment).filter(Boolean) : [])].slice(0, 6);
      if (!items.length) return json(res, 400, { error: "Pick at least one garment." });
      const body = { bodyChestCm: num(b.bodyChestCm, 50, 250), bodyWaistCm: num(b.bodyWaistCm, 40, 250) };
      const fitFor = (g) => fitVerdict({ usualSize: b.usualSize, garmentSize: g.size, fitPref: b.fitPref, condition: g.condition, garment: g, ...body });
      const { credits: left } = await credits().catch(() => ({ credits: null }));
      const plan = planBatch(items.length, left, Number(process.env.CREDIT_RESERVE || 20));
      const looks = [];
      for (const g of items.slice(0, plan.allowed)) { // sequential: stays under 12 starts/min
        try {
          const started = await createTryOn({ personImageId: b.personImageId, personImageUrl: b.personImageUrl, garment: g, consent: true,
            requestId: b.requestId ? `${b.requestId}-${g.id}`.slice(0, 128) : undefined });
          const done = started.status === "success" ? started : await pollTryOn(started.id);
          looks.push({ garment: g, status: done.status, resultUrl: done.resultUrl || started.resultUrl || null,
            message: done.message || null, fit: fitFor(g) });
        } catch (e) { looks.push({ garment: g, status: "failed", error: e.message, code: e.code || "UNKNOWN", fit: fitFor(g) }); }
      }
      for (const g of items.slice(plan.allowed)) looks.push({ garment: g, status: "deferred",
        error: "Held back by the credit reserve so the demo keeps working during judging.", fit: fitFor(g) });
      const ranked = rankLooks(looks);
      return json(res, 200, { mode: liveMode() ? "live" : "mock", plan, looks: ranked,
        impactIfAllKept: impactSummary(ranked.filter((l) => l.status === "success")),
        note: liveMode() ? "AI-generated try-on by Clothsy AI. Thrift items are one-off: the fit verdict matters as much as the picture."
                         : "DEMO PREVIEW (mock mode, no API key): images are placeholders, not AI try-ons. Fit verdicts are real." });
    }
    return json(res, 404, { error: "Not found" });
  } catch (e) { return json(res, e.status || 500, { error: e.message, code: e.code }); }
});
if (import.meta.url === `file://${process.argv[1]}`) server.listen(PORT, () => console.log(`ThriftFit http://localhost:${PORT} mode=${liveMode() ? "live" : "MOCK (no CLOTHSY_API_KEY)"}`));
