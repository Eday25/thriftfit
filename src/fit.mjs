// Fit-confidence engine. Thrift items are one-off (no size exchange, no
// returns), so a try-on picture alone is not enough: shoppers need a
// return-risk verdict. Two signals are combined:
//   1. size-label delta vs the shopper's usual size + fit preference
//   2. (when provided) body measurements vs flat garment measurements in cm,
//      scored on wearing ease. Measurements outweigh the label when present,
//      because thrift size labels vary wildly between brands and eras.
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
export const sizeIndex = (s) => SIZES.indexOf(String(s || "").toUpperCase());
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const EASE = { slim: [2, 8], regular: [6, 14], relaxed: [12, 24] };

function easeScore(ease, pref) {
  const [lo, hi] = EASE[pref] || EASE.regular;
  if (ease < 0) return { score: clamp(30 + ease * 6, 5, 30), note: "smaller than your body - will not close comfortably" };
  if (ease < lo) return { score: 55 + (ease / lo) * 25, note: "very close fit" };
  if (ease <= hi) return { score: 96, note: "comfortable wearing ease" };
  return { score: clamp(96 - (ease - hi) * 2.2, 35, 96), note: "roomy - expect a loose drape" };
}

export function fitVerdict({ usualSize, garmentSize, fitPref = "regular", condition = "good",
                             bodyChestCm = null, bodyWaistCm = null, garment = null } = {}) {
  const reasons = [];
  const parts = [];
  const u = sizeIndex(usualSize), g = sizeIndex(garmentSize);
  if (u >= 0 && g >= 0) {
    const diff = g - u;
    const pref = { slim: -0.5, regular: 0, relaxed: 0.5 }[fitPref] ?? 0;
    parts.push({ score: clamp(96 - Math.abs(diff - pref) * 34, 5, 96), weight: 1 });
    if (diff === 0) reasons.push("Same size label as you usually wear.");
    else if (diff > 0) reasons.push(`${diff} size${diff > 1 ? "s" : ""} up on the label - expect a looser drape.`);
    else reasons.push(`${-diff} size${diff < -1 ? "s" : ""} down on the label - may pull at chest/shoulders.`);
  }
  for (const [name, body, cloth] of [["Chest", bodyChestCm, garment?.chestCm], ["Waist", bodyWaistCm, garment?.waistCm]]) {
    if (body > 0 && cloth > 0) {
      const ease = cloth - body;
      const { score, note } = easeScore(ease, fitPref);
      parts.push({ score, weight: 2 }); // measurements beat labels
      reasons.push(`${name}: garment ${cloth} cm vs your ${body} cm (${ease >= 0 ? "+" : ""}${ease} cm ease, ${note}).`);
    }
  }
  if (!parts.length) return { score: null, label: "Unknown size", risk: "unknown",
    reasons: ["No size or measurements - ask the seller for flat measurements before reserving."] };
  let score = parts.reduce((a, p) => a + p.score * p.weight, 0) / parts.reduce((a, p) => a + p.weight, 0);
  if (fitPref !== "regular") reasons.push(`Scored for a ${fitPref} fit preference.`);
  if (condition === "like-new") { score += 2; reasons.push("Like-new condition: fabric has not stretched out."); }
  if (condition === "worn") { score -= 6; reasons.push("Worn condition: allow for fabric stretch and fading."); }
  score = Math.round(clamp(score, 5, 99));
  const risk = score >= 80 ? "low" : score >= 55 ? "medium" : "high";
  const label = risk === "low" ? "Likely fits" : risk === "medium" ? "Check measurements" : "Risky - no returns on thrift";
  return { score, label, risk, reasons };
}

export function rankLooks(looks) {
  return [...looks].sort((a, b) => (b.fit?.score ?? -1) - (a.fit?.score ?? -1));
}

// Credit guard: the 100 hackathon credits must survive into judging.
export function planBatch(requested, creditsLeft, reserve = 20) {
  const spendable = creditsLeft == null ? requested : Math.max(0, creditsLeft - reserve);
  const allowed = Math.min(requested, spendable, 12); // API: 12 starts/min
  return { allowed, deferred: requested - allowed, spendable };
}

export function impactSummary(kept) {
  const totalIdr = kept.reduce((a, l) => a + (l.garment?.priceIdr || 0), 0);
  const co2KgSaved = Math.round(kept.reduce((a, l) => a + (l.garment?.co2KgSaved || 0), 0) * 10) / 10;
  return { count: kept.length, totalIdr, co2KgSaved,
    note: "CO2 figure is an estimate vs buying equivalent new garments, not a measured saving." };
}
