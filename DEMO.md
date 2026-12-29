# Demo video prep — 1–3 min, public YouTube/Vimeo (record AFTER live key works)

Rules: show the project running, explain Clothsy API use, no third-party
trademarks/copyrighted music, judges may stop at 3:00. Target 1:45.
Record screen at 1280×720+, quiet room, English narration (script below) or
English captions. Use only a consented adult photo (the entrant's own) and
seller garment photos we have rights to. Never show the API key or email inbox.

## Shot list + narration
1. 0:00–0:15 Problem. Thrift catalogue on screen.
   "Thrift pieces are one-off: one size, no exchange, no returns. In Indonesia
   they sell over WhatsApp from one flat-lay photo — so shoppers guess."
2. 0:15–0:35 Photo + measurements. Upload own photo, tick consent, enter
   chest/waist cm, usual size M, regular fit.
   "One consented photo. It is re-encoded in the browser, stripping GPS
   metadata, and uploaded once to Clothsy — the id is reused for every garment."
3. 0:35–1:05 Batch try-on. Pick 4 pieces, press Try on; show progress, then
   ranked results (real Clothsy images, AI-labelled).
   "Four try-ons in one batch: POST /tryons per garment with consent, the
   garment title and an idempotency key, then polling. A credit guard never
   spends past our reserve."
4. 1:05–1:30 Fit verdicts. Zoom denim jacket 94/100 vs kebaya 24/100 reasons.
   "The picture is not enough on thrift. ThriftFit scores wearing ease in
   centimetres — this jacket gives +10 cm at the chest; the kebaya is smaller
   than my body, so it warns me before I reserve a no-returns piece."
5. 1:30–1:45 Keep tray + WhatsApp. Keep 2, show total + CO2 estimate label,
   open WhatsApp reserve text (do not send to a real number on camera).
   "Keep the winners, reserve on WhatsApp with the fit score attached.
   ThriftFit: try before you thrift."

## Before recording checklist
- [ ] Live mode badge visible ("LIVE — Clothsy AI API connected")
- [ ] At least ~30 credits left; batch of 4 max on camera
- [ ] Real garment photos for the 4 demo pieces (rights cleared) OR keep the
      labelled illustrations and say sellers replace them — do not fake results
- [ ] Consent checkbox ticked on camera; no minors, no other people's photos
- [ ] Captions/title in English; description links repo + Devpost
- [ ] Upload public, paste URL into DEVPOST.md + Devpost form

## Screenshot set (already captured, mock-labelled)
- screenshots/01-home.png — landing + consent + measurements
- screenshots/02-results-full.png — full flow, ranked verdicts, keep tray
- screenshots/03-results-crop.png — verdict cards close-up
Re-capture 02/03 in live mode once the key arrives (real AI results, labelled).
