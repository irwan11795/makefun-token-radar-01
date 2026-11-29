# Stage 7 design — screenshot 2 retake + peer-plot typography

## Changes (main.ts only, no model/filter/valuation change)

1. **Peer-plot axis ticks.** Was: integer powers of 10 inside the domain
   (0.1, 1, 10, ...). Now: fixed ticks at **0.1, 0.3, 1, 3** (log10
   scale), only those inside the plot domain `[10^llo, 10^lhi]` are
   drawn. For rank 1 (domain ~0.025–6.3) all four show.
2. **Label font sizes.** The peer-plot SVG has viewBox 560 wide and is
   displayed at ~1140px (`.wrap` max-width 1180 minus padding), so
   viewBox font sizes render at ~2.04x. The "this protocol" and
   "peer median" labels were font-size 12 in viewBox units, rendering
   at ~24px — much larger than the page typography (body 15px,
   .chart-note 12px). Reduced both to **font-size 6 (~12px rendered)**.
   Tick labels reduced 11 → 6 for the same reason, so the new ticks
   match the labels. No other SVG (TVL chart) touched — out of scope.
3. **Screenshot 2 retake.** Previous 2-detail.png (1440x1200) was
   scrolled to the valuation bar, cutting the protocol name/rank/
   category/chain header. New take: viewport **1440x1440**, scroll 383
   so "#1 Bittensor dTAO" sits 6px from the top (the detail header is
   389px down the page: page header + collapsed how-it-works above
   it). Visible in the frame: name/rank/category/chain, TVL chart,
   full valuation list + log-scale bar, peer plot + caption, and the
   "FARM PLAN — DEX" header. The farm plan's cost line starts 8px
   below the fold and no steps fit — the page span from the detail
   header to the first farm step is ~1540px against a 1440px frame,
   so the header is literally as much of the farm plan as fits.
   Kit gate (RULES.txt): long side ≤1440, short side ≥800 — 1440x1440
   satisfies both. Screenshots 1 and 3 retaken identically to stage 6
   (1440x900); they show no peer plot, so they are expected to come
   out byte-identical and are kept as-is if so.
5. **Peer-plot height 196 → 160.** The dots occupy only a +/-10 band
   around the middle and the labels sit at the edges, so the taller
   box was mostly empty space; 160 keeps every element with clear
   spacing (inner height 80, dots at mid +/- 10, median label and
   tick labels clear of the edges). This also saves ~70 rendered px,
   which is what lets the 1440-tall detail screenshot reach the farm
   plan header. TVL chart untouched (out of scope).
4. **Dossier regenerated** by re-running main.ts (buildDossier) after
   the dashboard + screenshot change; verified byte-identical on an
   independent buildDossier re-run, screenshot sha256 match, source
   text ≤65,536 bytes, total ≤1.5 MiB.

## Verification

- main.ts 2x runs exit 0, board.json + dashboard/index.html +
  dossier.json byte-identical.
- /tmp/verify-dashboard-stage7.mjs (stage-6 script + new checks):
  rank-1 plot has tick labels 0.1/0.3/1/3, label font-size attributes
  are 6, rendered "this protocol" label height ~12px; all 190 detail
  routes render with peer plot; zero console errors; no non-file://
  requests.
- New 2-detail.png opened and checked visually (name/rank/category/
  chain at top, valuation bar, peer plot with 4 ticks, farm plan
  start, no clipping).
