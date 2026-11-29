# Stage 4 — design decisions (fixed BEFORE any run)

Date: 2026-11-29. Author: stage-4 coordinator. Two parts, in order:
Part 1 = the last two valuation fixes (user-ordered, no further tuning
after this). Part 2 = farm plans + board.json.

## Part 1a — range calibration (ONE global rule, from backtest residuals)

- **Goal:** backtest coverage (actual inside [low, high]) ~70–80%
  (v2: 43.9%). This calibrates the UNCERTAINTY BAND, not the point
  estimate: implied mids do not move, so median APE / log-error /
  within-2× are unchanged by construction.
- **Method (fixed here):** run the leave-one-out backtest once with the
  unwidened band. For each of the 107 test protocols take
  `e = ln(actual / pred_mid)`.
  - `A = 75th percentile of |e|` — the absolute log-residual that a
    75%-coverage band must span on each side.
  - Widened band: EACH SIDE is widened in log space to AT LEAST A:
    `low' = mid × exp(-max(-ln(low/mid), A))`,
    `high' = mid × exp(max(ln(high/mid), A))`.
    A row whose peer band is already wider than A on a side keeps its
    peer band on that side; a row whose peer band is narrower is
    floored at A. One global rule, applied uniformly to every row
    (board rows and backtest predictions, same code path).
  - Why a floor, not a multiplier: model error is additive in log
    space, not proportional to peer spread. The first implementation
    tried here multiplied every band's log-width by W = A / median
    half-width (2.176); it hit the coverage target (72.9%) but blew
    already-wide bands up to 5,681× high/low ranges — a row whose
    peers already span 3 orders of magnitude does not have 5,681×
    uncertainty, it has the peer spread it has. The max-floor treats
    uncertainty as the larger of its two sources (peer dispersion,
    model error), which is the standard treatment, and keeps every
    band inside the range the peers actually support.
- **Honesty note:** A is fit on the same 107 leave-one-out residuals it
  is then measured on, so the resulting coverage is an IN-SAMPLE
  estimate — out-of-sample coverage on a fresh snapshot will be lower.
  This is a calibration the user ordered, not a claim about new data.
- **What is NOT tuned:** k, the near-dead floor, the curator fee proxy,
  the adjustments, the peer hierarchy — all unchanged from v2.

## Part 1b — category-median fallback for Yield + Liquid Staking (only these two)

- **Rule (user-ordered):** for categories where k-NN measured WORSE
  than the full category median in v2 — Yield (65.8% → 140.6%) and
  Liquid Staking (78.4% → 173.7%) — use the FULL category median
  (all peers in the category, same min-5 rule) instead of the k-nearest
  median. No other category changes.
- **Scope:** applies to board rows AND to the backtest (the backtest
  runs the identical pipeline — the fallback is inside `selectPeers`,
  which both share). Liquid Staking has no kept board rows (the house
  filter excludes the category), so its fallback only shows in the
  backtest; Yield has 15 kept rows, so it shows on the board too.
- **Peer level stays `category`**; `peerCount` becomes the full
  category peer count; the row is flagged `median-fallback`.

## Part 1c — curator fee proxy is an ASSUMPTION

- The 1% annual fees × 10× revenue multiple (0.10) is an ASSUMPTION,
  not a measurement: the snapshot has no fees or revenue field, so no
  fee rate can be measured from it. Marked explicitly as such in
  methodology.md (§2 and §4), in every curator row's formula text, and
  in the row's `flags` (`curator-fee-proxy-assumption`).

## Part 2 — farm plans + board.json

- **Playbook families (10), one per category group.** Each playbook
  has its own step templates, assets, risks, cadence and effort:
  dex (Dexs) · lending (Lending, CDP, CDP Manager, Uncollateralized
  Lending, Collateral Markets) · perps (Derivatives, Basis Trading,
  Interest Rate Derivatives, Leveraged Farming) · yield (Yield, Farm) ·
  rwa (RWA) · curator (Risk Curators, Onchain Capital Allocator, Yield
  Aggregator, Liquidity Manager, Indexes) · prediction (Prediction
  Market) · staking (Staking Pool, Restaking) · bridge (Bridge,
  Canonical Bridge, Cross Chain Bridge — 0 kept rows: the house filter
  excludes bridge categories, the playbook exists for completeness) ·
  liquid-staking (Liquid Staking, Liquid Restaking, Restaked BTC — 0
  kept rows, same reason) · other (Chain, CeDeFi, Anchor BTC,
  Decentralized BTC, Dual-Token Stablecoin, Stablecoin Wrapper,
  Payments, Crypto Card Issuer, Governance Incentives, Insurance).
- **Specificity rules (no generic copy):** every step is built from the
  row's own data — its primary chain and other chains by name, its TVL
  tier (position size $50/$100/$150/$250), its 7d change (growing /
  shrinking / unknown), its age (listed_at or unknown), its confidence
  (needs-check rows get a verify-first step), its category. Two rows in
  different categories — or on different chains — read differently.
  No token ticker is ever invented for a protocol: assets are named by
  class (stablecoins, native gas token, LP tokens, vault shares,
  tokenised T-bills) plus the row's real chain names.
- **Step shape:** 5–8 steps per row (count by playbook), each a single
  string 20–600 chars, ending with `Cost: … Time: …` (the judge scores
  concrete cost/time). Lengths are enforced in code (truncate to 596 +
  `...` like the starter; pad if under 20 — neither should ever fire).
- **Board row fields:** starter BoardRow shape (rank, slug, name,
  category, chains, tvl_usd, change_7d, mcap_usd, listed_at, gecko_id,
  symbol, token_status 'pre-token', age_days, implied_value_usd,
  model, farm_steps) PLUS: implied_value_low_usd / high_usd (whole
  dollars), confidence, peer_level, comparables, rank_score,
  likelihood, ease, flags[], farm_plan {playbook, cost_range, effort,
  cadence, risks[], why_this_protocol}. Extra keys are allowed by the
  gate; the five gate fields keep their exact names and types.
- **Integers:** implied low/mid/high are rounded to whole dollars.
  After rounding, mids are forced strictly decreasing by walking the
  board and subtracting $1 where a rounded mid would tie the one above
  (values are ≥ ~$490k, so $1 is meaningless; the gate only forbids a
  rise, but strict decrease is cleaner and matches the v2 tiebreak).
- **Output:** main.ts writes `<output>/board.json` where output is
  `--output` > `$MAKEFUN_OUTPUT_DIR` > `/output` (starter convention).
  The grader runs with /output; local testing uses --output.
- **Validation:** run main.ts 2× (byte-identical stdout + board.json),
  assert zero NaN/null in valuation payload and board (board keeps
  null ONLY in the snapshot-echo fields change_7d/mcap_usd/gecko_id/
  symbol/listed_at, exactly as the starter does), run the kit's
  `makefun check` on the repo worktree and report every row.
