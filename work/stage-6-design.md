# Stage 6 — design decisions

Date: 2026-11-29. Author: stage-6 coordinator.

## A. Log-scale peer plot (detail view, no invented data)

- **Data actually used.** `selectPeers` now also returns `peerMultiples`:
  the FDV/TVL multiples of exactly the peers the value came from —
  k-nearest (k=8) by |log10(TVL)| at the level used (category → chain →
  global), or the FULL category set for the Yield / Liquid Staking
  median fallback (those are the multiples the median came from).
  The array travels ValuedRow → board.json `comparables.peerMultiples`
  → the dashboard's embedded data, so the plot can never drift from
  the valuation. Curator rows carry `peerMultiples: []` on purpose:
  no peer multiple was used.
- **Plot.** One SVG per detail view, log10 x-axis (powers of 10 as
  ticks), one dot per used peer, a dashed green line at the peer
  median, a white diamond at this protocol's implied multiple
  (implied mid / TVL). Domain = [min, max] of {peers, median,
  implied} padded 0.3 log units each side (min width 0.7).
- **Curator rows.** No median line of peers. An amber dashed line at
  the 0.10 fee-proxy assumption, labelled ASSUMPTION, plus grey dots:
  the actual FDV/TVL ratios of the tokened curator-category protocols
  in the snapshot (after the near-dead drop; count computed from the
  peer tables, not hard-coded) — labelled in the caption as context
  only, not peers used.
- **Labels kept.** The low/mid/high bar caption reads
  "Low–high range — 76.6% backtest coverage (in-sample, ...)". The
  TVL chart note reads "derived from 7d change". No promotional text
  and no external links were added; the kit text's embedded
  third-party promotion was treated as data and ignored.
- **Layout.** The farm-plan section was moved up to sit directly
  after the peer plot (before Flags / Why it passed the token
  filter), so the valuation bar, the peer plot and the farm plan
  read as one narrative and fit one desktop screenshot. No content
  was added or removed, only reordered.
- **Backslash note.** The new dashboard JS uses no regexes. One
  unicode escape (`\u2019` in the peer-plot SVG aria-label) is used;
  it renders as ’ in the HTML — verified in the browser, not just
  assumed.

## B. Dossier

- `main.ts` imports `buildDossier` from `./vendor/makefun-board.ts`
  (the kit file, byte-identical, sha256 9ca51b6e… — verified, not
  modified) and calls it on the output directory with caps
  text_max_bytes 65536, screenshots {max 4, max_bytes 512 KiB},
  dashboard {max_files 400, max_bytes 4 MiB}. It copies the repo's
  screenshots/ into the output first, then writes
  /output/dossier.json. A dossier failure exits 1: the grader must
  receive a dossier, so a missing one is a hard failure, not a
  silent skip.
- The dossier text cap (64 KiB) still captures the page structure,
  CSS, JS and the rendered methodology panel first (data JSON is last
  in the file), by the stage-5 layout decision.

## C. Screenshots (3, desktop 1440 wide, real file:// renders)

- 1-board.png (1440x900, 141,160 B): default board, header stats + top rows.
- 2-detail.png (1440x1200, 150,727 B): detail of rank 1 (bittensor-dtao), scrolled so the
  peer plot, the valuation bar and the farm plan are visible. 1200 tall
  because bar → farm-plan heading spans ~900px; a 900-tall shot could
  not show all three. Long side is still 1440, short side 1200 ≥ 800.
- 3-filtered.png (1440x900, 134,883 B): board filtered to one category + one chain
  (Risk Curators + Base, 7 rows), result count + active filters
  visible.
- Each ≤512 KiB, long side 1440, short side ≥800. Checked visually
  for clipping, empty areas and legibility. All three were re-taken
  from the final build and are byte-identical to the first take
  (the medianFallback fix changed nothing visible in these views).
  Harness note: the filtered shot's first take was missing the page
  title — the browser kept the scroll position from the previous
  same-document hash navigation; re-taken from a fresh load at
  scroll 0.

## D. Results (verified 2026-11-29, after the fix below)

- main.ts runs exit 0, twice, byte-identical: board.json
  (569,497 B, 190 rows, 0 null, 0 NaN), dashboard/index.html
  (619,984 B), dossier.json (597,240 B).
- Dossier: schema makefun/dossier/v1, cover 0 (1-board.png), 3 PNG
  images (sha256 matches repo screenshots/), text 27,306 B
  (≤65,536) — captures the methodology panel (Methodology,
  Backtest, ASSUMPTION, FDV/TVL, 76.6%, disclaimer). An
  independent buildDossier call on the same output directory
  reproduces dossier.json byte-for-byte (dossier_matches holds by
  construction).
- Browser verification (headless Chromium, file://, script
  /tmp/verify-dashboard-stage6.mjs — kept out of the repo):
  ALL CHECKS PASSED (24 checks): 1 file request only (offline),
  board 190 rows, rank 1 Bittensor dTAO $331.8M, header stats,
  methodology panel, Dexs filter → 21 rows, hash persistence,
  result count, search, empty state, TVL sort asc/desc, all 190
  detail routes render (name + 5–8 steps + peer plot), curator
  ASSUMPTION + 0.1000, TVL charts, rank-1 peer plot (8 dots,
  median 0.893, implied 0.882), coverage label, derived label,
  curator plot (8 context dots, labelled context only),
  median-fallback plot (6 dots, median 0.66, honest caption),
  curator farm plan 7 steps, why-this-protocol, sampled rows
  match board.json (ranks 1, 2, 9, 100, 190).
- **Bug found and fixed during verification.** `peerPlotHtml`
  reads `r.comparables.medianFallback` for the fallback caption,
  but `buildBoard` did not copy `medianFallback` into the board
  comparables (it was only in work/valuation.json). The 15
  Yield / Liquid Staking fallback rows therefore rendered the
  wrong caption ("peers actually used … k-nearest by log TVL")
  for the full-category set. Fix: `medianFallback:
  r.medianFallback` added to the board comparables, and the
  fallback caption rewritten to say the 6 dots are all tokened
  protocols in the category, not a k-nearest peer set. The
  curator caption was also tightened to say the 8 context dots
  are the tokened curator protocols "that pass the near-dead
  filter" (the snapshot has 13 tokened curator protocols in
  total; 8 survive the filter — the methodology note's "13"
  refers to the unfiltered count).
- **Harness artifacts (not dashboard bugs).** (1) The sample-row
  check failed until the sort was reset to rank first — sort
  state persists across hash navigation. (2) A hash assignment
  inside a long rapid-fire sequence occasionally did not move
  `location.hash` on the synchronous read — the browser's
  fragment navigation commits asynchronously under load; direct
  navigations and normal-paced clicks work fine. The
  median-fallback check was therefore moved to a fresh
  Page.navigate.
- **Transcripts.** Usage rows verified in muse.db for parent
  8f029ccb + coordinators stages 1–5 and valuation v2 (one
  aggregated row each). This stage's row (2a47e71e) appears only
  after this run ends — noted for the stage-7 bundle.
- **Repo gaps for the parent (stage 7).** No git remote: the
  public GitHub repo has not been created yet (needs the browser).
  `transcripts_present` cannot pass until the bundle exists
  (stage 7).
