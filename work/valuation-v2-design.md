# Valuation v2 — design decisions (fixed BEFORE any backtest run)

Date: 2026-11-29. Author: valuation-fix coordinator.
Purpose: fix the three known weaknesses of the stage-3 valuation
(median APE 91.3%, Dexs 172%, Bridge 425%, Risk Curators with 1 peer
dominating the top 10) without tuning to fit the backtest.

## Anti-tuning rule

Every parameter below is chosen here, from principle, BEFORE the new
backtest is run and BEFORE the "before" metrics for the new metric set
are computed. No parameter is chosen by looking at backtest results.
No grid search, no trying combinations and picking the best scorer.
The new pipeline is run ONCE and reported as-is. If the user's target
(median error < 60%, within-2x share > 60%) is not met, the report says
so honestly with the reason — that is the correct answer, not a failure.

## Decision 1 — size-aware peers: k = 8 nearest by |log10(TVL)|

- **Value: k = 8.** Within a level (category, then chain, then global),
  take the 8 peers whose log10(TVL) is closest to the target's log10(TVL);
  the multiple used is the median (p25/p75 for the low/high band) of those 8.
- **Why 8:** the usable categories (≥5 tokened peers) have 5–15 peers,
  median 9 — so k = 8 uses nearly all peers of a typical category while
  still being genuinely local where the peer set is large (Ethereum 62
  peers, global 128). A median of 8 is stable enough to trust, and 8 is
  in the usual k-NN ballpark (√128 ≈ 11) without being so large that
  "nearest" stops meaning anything. If a level has fewer than 8 peers
  (but ≥ the 5-peer minimum), all of them are used.
- **Fallback unchanged:** category (min 5) → chain (min 5) → global (min 1).
  k-nearest applies at every level that is used.
- **Tiebreak:** equal |Δlog10(TVL)| breaks by slug ascending — deterministic.

## Decision 2 — near-dead peers: drop mcap < $1,000,000 OR mcap/TVL < 0.01

- **Values (fixed, round, a-priori):** market cap under $1M, or a
  market-cap-to-TVL ratio under 0.01 (1%).
- **Why:** a token under $1M market cap has no meaningful liquid market
  to learn a valuation multiple from; a token worth under 1% of the
  protocol's TVL has been priced by the market as nearly worthless
  relative to the protocol — it is not a comparable for a future token.
  The $1M figure is the one the user specified (~$1M); 0.01 is a round
  floor below the global p25 multiple (0.047), so it only removes the
  extreme left tail.
- **Scope:** the drop applies to the peer tables AND to the backtest test
  set (same rule, same universe) — a near-dead token has no meaningful
  "actual value" to predict. The old mcap ≤ 0 drop (16 protocols) is
  subsumed by this rule. The new backtest n and the dropped count are
  reported, not chosen.

## Decision 3 — curator / vault / asset-manager categories

- **Rule (from the business model, not from multiples):** a category is
  curator-like when its protocols primarily hold and manage third-party
  assets in vaults / strategies / allocations / index products and earn
  management or performance fees on assets under management — the TVL
  is someone else's money under management, not the protocol's own
  market, pool, or collateral.
- **List (applying the rule to the snapshot's categories):**
  Risk Curators, Onchain Capital Allocator, Yield Aggregator,
  Liquidity Manager, Indexes, Options Vault.
- **Boundary (explicit):** Staking Pool / Liquid Staking / Lending / CDP
  are NOT curator-like under this rule — their TVL is the protocol's own
  staking or lending market, and their peer multiples already sit far
  below DEX/Lending levels (Liquid Staking median 0.041), i.e. the
  market already prices them as fee businesses. CDP Manager is not
  included either (collateral backing debt, interest-fee economics,
  closer to Lending).
- **Treatment — fee proxy, not a peer multiple:** for curator rows,
  implied multiple = feeRate × revenueMultiple = 0.01 × 10 = **0.10**.
  feeRate 1% of TVL per year is the central round assumption for
  vault/curator fees (typical range ~0.5–2% management/performance,
  blended); revenueMultiple 10× annual fees is a round, conservative
  multiple for a fee business. Same adjustments as other rows apply.
  Low/high band: 0.5× / 2× mid (the fee proxy is uncertain within a
  factor of 2 either way). Every curator row is flagged in its breakdown
  (`curatorAdjustment` + formula text) and the peer level is recorded
  as `curator` (no peer set). The same treatment applies inside the
  backtest, so the fee proxy is tested against real curator market caps.

## Decision 4 — leave-one-out order (critical)

In the backtest, the protocol being tested is removed from the peer
tables by slug BEFORE the k-nearest selection. Self is distance 0 from
itself, so removing it after selection would leave it in the 8 nearest
and leak its own multiple into the prediction. The old code removed by
value (indexOf); the new code removes by slug (exact).

## Decision 5 — metrics and the "before" numbers

- **Metrics (same definitions for before and after):** median APE
  (median |pred − actual| / actual), median log-error
  (median |ln(pred / actual)|), share within 2× (pred in [0.5×, 2×]
  actual), share inside the low–high range (actual in [low, high]),
  plus per-category median APE and median log-error (n ≥ 5).
- **"Before" for the new metrics** is computed by reimplementing the OLD
  method (full-category median, min 5, no near-dead drop, no k-nearest,
  no curator treatment) in a scratch script outside the repo, and running
  it with the same leave-one-out and the same metric definitions.
  The scratch is validated first: it must reproduce the recorded
  stage-3 numbers on the original universe (median APE 91.3%, same
  per-category values). Only then are its new-metric numbers trusted.
- **Fair comparison:** before-vs-after is compared on the SAME test
  universe (the new, near-dead-filtered universe). The old-method
  numbers on the original n = 128 universe are also reported for
  continuity, but they are not the comparison.

## Expected effects (qualitative only — no numeric predictions)

- k-nearest should help most at chain/global level, where peer sets are
  large and size varies by orders of magnitude; little change inside
  small categories (5–9 peers), where k = 8 takes nearly all of them.
- The near-dead drop should remove the extreme low tail of peer
  multiples and the meaningless test cases.
- The curator fee proxy should cut the top-3 Risk Curators' implied
  values by roughly 2–3× versus the old peer multiple and reshuffle the
  top 10 — the ranking should stop being dominated by AUM size alone.
- The remaining error is expected to stay large: within-category
  multiples still span 20×+, the peer sets are thin, and mcap is only
  a proxy for FDV. The target (median < 60%, within-2× > 60%) may not
  be reachable with this data; that outcome is reported, not tuned away.
