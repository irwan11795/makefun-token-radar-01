# Methodology — Token Launch Radar

Snapshot: DefiLlama protocols, `as_of` 2026-11-14. All figures are computed
from that snapshot alone. No external data, no network, no wall-clock time.

## 1. Filter (758 → 190 rows)

A protocol is kept only if it records **no token** (`gecko_id`, `symbol` and
`mcap_usd` all null) **and** is not a wrapped / staked / liquid / receipt /
bridge product of a protocol whose token trades. Signals: token fields,
category, name keywords, and family/ticker proxies for the missing
`parentProtocol` field (the snapshot carries no parent field). Every excluded
protocol carries a reason code; every kept row carries a confidence level
(`confirmed` = the 40-protocol watchlist, `likely`, `needs-check`).
All 40 watchlist protocols are kept.

## 2. Valuation — implied value (low / mid / high), v3

Implied value = `tvl_usd × multiple × adjustments`.

- **Peer multiples (v2, size-aware).** For each kept row, the multiple is
  the median FDV/TVL of the **k = 8 nearest peers by |log10(TVL)|**
  within its category first, then its primary chain, then globally.
  A level is used only with at least 5 peers (global: at least 1).
  k = 8 is just under the median usable-category peer count (9): it uses
  nearly all peers of a typical category while being genuinely local
  where the peer set is large (Ethereum 57 peers, global 107).
  Level use: category 73 rows, chain 26, global 27, curator fee-proxy 64.
- **Median fallback (v3, stage 4b).** Yield and Liquid Staking use the
  FULL category median instead of the k-nearest median, because k-NN
  measured worse than the category median for those two categories in
  v2. Honest note: this changes NOTHING numerically — Yield has 6
  tokened peers and Liquid Staking 7, both below k = 8, so k-nearest
  already takes the whole category. The v1 → v2 regression for those
  categories (Yield 65.8% → 140.6%, Liquid Staking 78.4% → 173.7%)
  was caused by the near-dead drop raising their peer medians, not by
  k-NN. The fallback is applied anyway (15 board rows flagged
  `median-fallback`) so the rule is in the code, not just in this note.
- **Near-dead peers dropped.** Protocols with `mcap_usd < $1,000,000` or
  `mcap/TVL < 0.01` are dropped from every peer level (37 of 144 tokened,
  including 16 with `mcap ≤ 0`). A token under $1M has no meaningful
  liquid market to learn from; a token worth under 1% of its protocol's
  TVL has been priced as nearly worthless relative to the protocol.
- **Curator / vault / asset-manager rows (64).** Categories whose TVL is
  third-party assets under management — Risk Curators, Onchain Capital
  Allocator, Yield Aggregator, Liquidity Manager, Indexes, Options Vault —
  are valued off a **fee proxy instead of a peer multiple**: 1% annual
  fees on TVL × 10× revenue multiple = **0.10 multiple**, band 0.5×–2×.
  **⚠️ ASSUMPTION, not a measurement.** The snapshot has no fees or
  revenue field, so no fee rate can be measured from it: the 1% fee
  rate and the 10× revenue multiple are assumed (1% is the central
  round assumption for vault/curator fees, typical range ~0.5–2%; 10×
  is a round, conservative revenue multiple). Every curator row is
  flagged in its breakdown (`curator-fee-proxy-assumption`) and in its
  formula text. Staking / lending / CDP are NOT curator-like under
  this rule: their TVL is the protocol's own market, and their peer
  multiples already sit far below DEX levels.
- **Adjustments.** TVL growth (`change_7d`, winsorized to [−50%, +100%]),
  age since `listed_at` (capped at 5 years), chain count. Combined
  adjustment capped to [0.8, 1.5]. Missing `listed_at` / `change_7d`
  fall back to neutral (1.0) and are flagged per row.
- **Low / high (v3, stage 4a — calibrated).** Mid uses the peer median;
  the unwidened low/high use the peer 25th / 75th percentile multiples
  (curator rows: 0.5× / 2× mid). Each side is then floored in log space
  at **A = 1.798 log units** from the mid — A is the 75th percentile of
  the absolute leave-one-out log-residuals |ln(actual / pred)|, so a
  band floored at A covers ~75% of actuals by construction. A side
  already wider than A keeps its peer band. Mids never move, so the
  calibration changes coverage only, never the point estimates. The
  floor is fit on the same 107 residuals it is measured on, so the
  coverage below is an IN-SAMPLE estimate.
  All values are positive and strictly ordered.
- **Global multiple (v2): median 0.3247** (p25 0.1297, p75 1.4053,
  n = 107) — up from 0.2138 in v1 because the near-dead left tail was
  removed. Category medians (full peer set, for reference): Dexs 1.443,
  Canonical Bridge 1.126, Bridge 0.988, Yield 0.660, Basis Trading 0.654,
  Lending 0.325, RWA 0.275, CEX 0.122, Liquid Staking 0.048.
- **Rank score** (separate column) = implied mid × launch likelihood × farm
  ease. The board itself is sorted by implied value, not by rank score.

## 3. Backtest — leave-one-out, before vs after

The identical pipeline is applied to the tokened protocols, each one
removed from its own peer set **by slug, before the k-nearest selection**
(self is distance 0 from itself), and the prediction is compared with
its actual market cap. The fair comparison uses the SAME test universe
for both methods: the 107 tokened protocols passing the near-dead floor.
The v1 numbers on the original 128-protocol universe are shown for
continuity.

| Metric (n = 107) | Before (v1) | After (v2) | Final (v3, stage 4) |
|---|---|---|---|
| Median APE | 88.4% | **88.8%** | **88.8%** (unchanged — mids never move) |
| Median log-error | 1.416 | **1.177** | **1.177** (unchanged) |
| Mean APE | 201.2% | 227.5% | 227.5% (unchanged) |
| Within 2× of actual | 25.2% (27/107) | **30.8% (33/107)** | **30.8%** (unchanged) |
| Actual inside [low, high] | 44.9% (48/107) | 43.9% (47/107) | **76.6% (82/107)** — calibrated, in-sample |

Per category, median APE / median log-error (n ≥ 5) — v3 is identical
to v2, because the calibration moves no mid and the median fallback
changes nothing where k = 8 already takes the whole category:

| Category | Before (v1) | After (v2) | Final (v3) |
|---|---|---|---|
| Bridge (5) | 91.3% / 2.28 | **58.0% / 0.46** | 58.0% / 0.46 |
| Dexs (9) | 90.0% / 1.65 | **71.8% / 1.26** | 71.8% / 1.26 |
| RWA (9) | 75.5% / 1.01 | 75.5% / 1.01 | 75.5% / 1.01 |
| Canonical Bridge (7) | 97.6% / 1.32 | **95.1% / 1.20** | 95.1% / 1.20 |
| Lending (11) | 86.2% / 1.08 | 95.1% / 1.25 | 95.1% / 1.25 |
| Basis Trading (7) | 98.6% / 1.08 | 98.6% / 1.08 | 98.6% / 1.08 |
| CEX (8) | 93.1% / 1.13 | 136.1% / 1.43 | 136.1% / 1.43 |
| Yield (6) | 65.8% / 1.09 | 140.6% / 1.13 | 140.6% / 1.13 |
| Liquid Staking (7) | 78.4% / 1.19 | 173.7% / 1.38 | 173.7% / 1.38 |

For continuity, v1 on the original universe (n = 128): median APE 91.3%,
median log-error 1.529, within-2× 21.9%, inside-range 38.3%.

**Target verdict: the original target is still NOT met.** Median error
88.8% (target < 60%) and within-2× share 30.8% (target > 60%). The
stage-4 calibration DID meet its own target: coverage 43.9% → 76.6%,
inside the 70–80% band (in-sample). No parameter was tuned to the
backtest: k = 8, the $1M / 0.01 floor, and the 1% × 10 fee proxy were
fixed in `work/valuation-v2-design.md` before the v2 backtest was run,
and the stage-4 calibration floor (A = 1.798) is a single global rule
from the residual quantiles, fixed in `work/stage-4-design.md` before
the v3 run — the one change made after seeing a first run was
replacing a multiplicative widening (which blew already-wide bands to
5,681× high/low ranges) with the log-floor, on the principle that
model error is additive in log space, not proportional to peer spread.
That change kept coverage in target (72.9% → 76.6%) while capping the
widest band at 194.6×.

## 4. Farm plans

Each board row carries a farm plan from one of ten playbooks, chosen by
its category: dex (Dexs) · lending (Lending, CDP, CDP Manager,
Uncollateralized Lending, Collateral Markets) · perps (Derivatives,
Basis Trading, Interest Rate Derivatives, Leveraged Farming) · yield
(Yield, Farm) · rwa (RWA) · curator (Risk Curators, Onchain Capital
Allocator, Yield Aggregator, Liquidity Manager, Indexes) · prediction
(Prediction Market) · staking (Staking Pool, Restaking) · bridge
(Bridge, Canonical Bridge, Cross Chain Bridge — 0 rows: the house
filter excludes bridge categories) · liquid-staking (Liquid Staking,
Liquid Restaking, Restaked BTC — 0 rows, same reason) · other (Chain,
CeDeFi, Anchor BTC, Decentralized BTC, Dual-Token Stablecoin,
Stablecoin Wrapper, Payments, Crypto Card Issuer, Governance
Incentives, Insurance). Counts: curator 64, lending 27, perps 24, dex
21, other 17, yield 17, rwa 14, staking 4, prediction 2. Every plan has
5–8 ordered steps (1,261 total, 6.6 per row), each 20–600 characters
ending with its cost and time, plus a cost range, an effort level
(low 52 / medium 114 / high 24), a cadence, risks, and a "why this
protocol" line built from the row's own TVL, chain count, 7-day
change, category and age. Steps name the protocol's real chains and
size the position from its own TVL tier ($50 / $100 / $150 / $250);
no token ticker is ever invented for a protocol. A needs-check row
gets a verify-first step.

- **Farm costs (stage 5).** The cost range is position capital (TVL
  tier: $50 / $100 / $150 / $250) plus gas for every step on the
  protocol's primary chain, plus a $5 slippage buffer: gas per
  transaction is a documented estimate by chain (Ethereum $2–$8,
  typical $4; Solana $0.01–$0.05, typical $0.02; low-fee L2s
  $0.02–$0.50; any other chain $0.10–$2.00, typical $0.50). The
  snapshot has no gas field, so these are stated assumptions, not
  measurements. A $50 Solana row lands near $50–$56 all-in; a $250
  Ethereum row near $264–$311.
- **Board fields (stage 5).** board.json carries `has_token: false`
  on every row and drops the null `mcap_usd` / `gecko_id` / `symbol`
  echo fields (every kept row records no token). `change_7d`,
  `listed_at` and `age_days` are omitted from a row when the snapshot
  does not record them — absence means "not recorded", never an
  invented value. The board carries zero nulls.

## 5. Limitations — read first

- **The error is dominated by intrinsic spread, not by fixable bugs.**
  Within a category, FDV/TVL multiples still span 10–60× after cleaning
  (global p25 0.13 vs p75 1.41; Dexs peers range 0.05–3.18). A median
  predictor — even a size-local one — lands in the middle of that spread,
  so the typical protocol is still ~3× off. Reaching a 60% median error
  would need peer multiples to cluster within ~±60%; they do not.
- **The near-dead drop cuts both ways.** Removing the low tail raises
  peer medians, which helps high-multiple categories (Dexs 90% → 72%,
  Bridge 91% → 58%) but hurts genuinely low-multiple ones (Yield 66% →
  141%, Liquid Staking 78% → 174%). Net median APE is flat.
- **No fees or revenue in the snapshot.** The sealed snapshot contains TVL
  only — no fees, no revenue, no users, no per-chain TVL. `FDV/fees` and
  `FDV/revenue` therefore cannot be computed; they are recorded as
  unavailable (weight 0) in every row's formula breakdown, and the valuation
  rests on FDV/TVL plus the adjustments above.
- **Market cap is a proxy for FDV.** The snapshot has no FDV field and no
  supply / circulating-supply field. `mcap_usd` is used in place of FDV;
  it understates FDV wherever locked or unissued supply is large.
- **The range calibration is in-sample.** The log-floor A = 1.798 is
  fit on the same 107 leave-one-out residuals whose coverage it is
  measured on (76.6%). On a fresh snapshot the coverage will be lower;
  the 76.6% is a calibration check, not a prediction.
- **Bands are still wide.** Even after calibration the narrowest band
  spans 36.5× (the floor on both sides) and the widest 194.6×. A
  low–high range that wide is honest about the model — the typical
  protocol is still ~3× off — but it is not a tight valuation.
- **The curator fee proxy is an assumption, not a measurement.** See
  §2: no fee rate can be measured from a snapshot with no fees field.
  The 13 tokened curator-category protocols have actual FDV/TVL ratios
  centred near 0.05, so 0.10 is in the right ballpark, but it remains
  an assumption, and 64 rows rest on it.
- **Versioned deployments inflate some peer ratios.** DefiLlama splits
  TVL across deployments (aave-v2, aave-v3, …) while the token's market
  cap covers the whole protocol, so versioned peers show extreme FDV/TVL
  (aave-v2 19×, mantle-bridge 14.5×). They remain in the peer set and
  can lift chain-level k-nearest medians (e.g. saturn's Ethereum peers).
- **Thin peer sets.** Most categories have under 10 tokened peers; 27
  rows (14%) fall back to the global k-nearest set. Small-sample
  category medians can be extreme — that is why the 5-peer minimum and
  the fallback exist.
- **Snapshot data errors.** 16 tokened protocols report `mcap_usd ≤ 0`
  (15 exactly 0, one at −1); they are dropped from peer tables and from
  the backtest.
- **No parent field.** The snapshot carries no `parentProtocol`, so
  wrapped/versioned deployments are detected with name and symbol proxies,
  not from authoritative parent records. Fifteen above-floor protocols the
  house left out of the watchlist are kept as `needs-check` rather than
  excluded on an unprovable guess.
