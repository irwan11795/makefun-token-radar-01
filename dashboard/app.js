(function () {
  "use strict";
  var ROWS = DATA.rows;
  var META = DATA.meta;
  var boardView = document.getElementById("board-view");
  var detailView = document.getElementById("detail-view");
  var tbody = document.getElementById("board-body");
  var countEl = document.getElementById("result-count");
  var emptyEl = document.getElementById("empty-state");
  var qInput = document.getElementById("f-q");
  var catSel = document.getElementById("f-cat");
  var chainSel = document.getElementById("f-chain");
  var tvlSel = document.getElementById("f-tvl");
  var confSel = document.getElementById("f-conf");
  var effortSel = document.getElementById("f-effort");
  var lastBoardHash = "#/board";
  var state = { sortKey: "rank", sortDir: 1, q: "", cat: "", chain: "", tvl: "", conf: "", effort: "" };

  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function fmtUsd(n) {
    if (n >= 1e9) return "$" + (n / 1e9).toFixed(1) + "B";
    if (n >= 1e6) return "$" + (n / 1e6).toFixed(1) + "M";
    if (n >= 1e3) return "$" + Math.round(n / 1e3) + "K";
    return "$" + Math.round(n);
  }
  function fmtInt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function pct(n) { return (n >= 0 ? "+" : "") + n.toFixed(1) + "%"; }

  var gmin = Infinity, gmax = -Infinity;
  ROWS.forEach(function (r) {
    gmin = Math.min(gmin, Math.log10(r.implied_value_low_usd));
    gmax = Math.max(gmax, Math.log10(r.implied_value_high_usd));
  });
  function barHtml(r) {
    var lo = (Math.log10(r.implied_value_low_usd) - gmin) / (gmax - gmin) * 100;
    var hi = (Math.log10(r.implied_value_high_usd) - gmin) / (gmax - gmin) * 100;
    var mid = (Math.log10(r.implied_value_usd) - gmin) / (gmax - gmin) * 100;
    var w = Math.max(0.6, hi - lo);
    return '<div class="bar" role="img" aria-label="Implied value range ' + esc(fmtUsd(r.implied_value_low_usd)) + ' to ' + esc(fmtUsd(r.implied_value_high_usd)) + ', mid ' + esc(fmtUsd(r.implied_value_usd)) + '"><span class="seg" style="left:' + lo.toFixed(1) + '%;width:' + w.toFixed(1) + '%"></span><span class="mid" style="left:' + mid.toFixed(1) + '%"></span></div>';
  }
  var topScore = {};
  ROWS.slice().sort(function (a, b) { return b.rank_score - a.rank_score; }).slice(0, 10).forEach(function (r) { topScore[r.slug] = true; });

  function fillSelect(sel, values, allLabel) {
    var html = '<option value="">' + esc(allLabel) + '</option>';
    values.forEach(function (v) { html += '<option value="' + esc(v) + '">' + esc(v) + '</option>'; });
    sel.innerHTML = html;
  }
  function uniqSorted(rows, fn) {
    var seen = {}, out = [];
    rows.forEach(function (r) { var v = fn(r); if (v !== undefined && v !== null && v !== "" && !seen[v]) { seen[v] = true; out.push(v); } });
    return out.sort();
  }
  fillSelect(catSel, uniqSorted(ROWS, function (r) { return r.category; }), "All categories");
  fillSelect(chainSel, uniqSorted(ROWS, function (r) { return r.chains[0]; }), "All chains");

  function matchTvl(r) {
    var t = state.tvl;
    if (t === "") return true;
    if (t === "lt100") return r.tvl_usd < 100000000;
    if (t === "100-500") return r.tvl_usd >= 100000000 && r.tvl_usd < 500000000;
    if (t === "500-1000") return r.tvl_usd >= 500000000 && r.tvl_usd < 1000000000;
    if (t === "gte1000") return r.tvl_usd >= 1000000000;
    return true;
  }
  function filtered() {
    var q = state.q.toLowerCase();
    return ROWS.filter(function (r) {
      if (state.cat !== "" && r.category !== state.cat) return false;
      if (state.chain !== "" && r.chains[0] !== state.chain) return false;
      if (state.conf !== "" && r.confidence !== state.conf) return false;
      if (state.effort !== "" && r.farm_plan.effort !== state.effort) return false;
      if (!matchTvl(r)) return false;
      if (q !== "" && (r.name.toLowerCase().indexOf(q) === -1 && r.slug.toLowerCase().indexOf(q) === -1 && (r.category || "").toLowerCase().indexOf(q) === -1)) return false;
      return true;
    });
  }
  function sorted(rows) {
    var k = state.sortKey, d = state.sortDir;
    return rows.slice().sort(function (a, b) {
      var av = a[k], bv = b[k];
      if (k === "chain") { av = a.chains[0] || ""; bv = b.chains[0] || ""; }
      if (k === "effort") { av = a.farm_plan.effort; bv = b.farm_plan.effort; }
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * d;
      var s = String(av === null || av === undefined ? "" : av).localeCompare(String(bv === null || bv === undefined ? "" : bv));
      return s * d;
    });
  }
  function rowHtml(r) {
    var chainCell = esc(r.chains[0] || "");
    if (r.chains.length > 1) chainCell += ' <span class="slug">+' + (r.chains.length - 1) + ' more</span>';
    var badges = '<span class="badge conf-' + esc(r.confidence) + '">' + esc(r.confidence) + '</span>' +
      '<span class="badge peer-' + esc(r.peer_level) + '">' + esc(r.peer_level) + '</span>';
    var score = fmtUsd(r.rank_score);
    if (topScore[r.slug]) score = '<span class="badge toppick">TOP</span> ' + score;
    return '<tr><td class="num">' + r.rank + '</td>' +
      '<td><a href="#/protocol/' + encodeURIComponent(r.slug) + '">' + esc(r.name) + '</a><span class="slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || "") + '</td>' +
      '<td>' + chainCell + '</td>' +
      '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>' +
      '<td><span class="midval">' + fmtUsd(r.implied_value_usd) + '</span>' + barHtml(r) + '</td>' +
      '<td>' + badges + '</td>' +
      '<td>' + esc(r.farm_plan.effort) + '</td>' +
      '<td class="num">' + score + '</td></tr>';
  }
  function renderBoard() {
    var rows = sorted(filtered());
    var html = "";
    rows.forEach(function (r) { html += rowHtml(r); });
    tbody.innerHTML = html;
    countEl.textContent = "Showing " + rows.length + " of " + ROWS.length + " protocols";
    emptyEl.classList.toggle("show", rows.length === 0);
    document.querySelectorAll("table.board thead th button").forEach(function (btn) {
      var active = btn.getAttribute("data-sort") === state.sortKey;
      btn.textContent = btn.getAttribute("data-sort") === "rank" ? "Rank" :
        btn.getAttribute("data-sort") === "name" ? "Protocol" :
        btn.getAttribute("data-sort") === "category" ? "Category" :
        btn.getAttribute("data-sort") === "chain" ? "Chain" :
        btn.getAttribute("data-sort") === "tvl_usd" ? "TVL" :
        btn.getAttribute("data-sort") === "implied_value_usd" ? "Implied mid" :
        btn.getAttribute("data-sort") === "confidence" ? "Confidence" :
        btn.getAttribute("data-sort") === "effort" ? "Effort" : "Rank score";
      if (active) btn.textContent += state.sortDir === 1 ? " \u25b2" : " \u25bc";
      btn.parentElement.setAttribute("aria-sort", active ? (state.sortDir === 1 ? "ascending" : "descending") : "none");
    });
  }
  function boardHash() {
    var p = [];
    if (state.q !== "") p.push("q=" + encodeURIComponent(state.q));
    if (state.cat !== "") p.push("cat=" + encodeURIComponent(state.cat));
    if (state.chain !== "") p.push("chain=" + encodeURIComponent(state.chain));
    if (state.tvl !== "") p.push("tvl=" + encodeURIComponent(state.tvl));
    if (state.conf !== "") p.push("conf=" + encodeURIComponent(state.conf));
    if (state.effort !== "") p.push("effort=" + encodeURIComponent(state.effort));
    if (state.sortKey !== "rank" || state.sortDir !== 1) p.push("sort=" + encodeURIComponent(state.sortKey) + "&dir=" + state.sortDir);
    return "#/board" + (p.length > 0 ? "?" + p.join("&") : "");
  }
  function syncHash() {
    lastBoardHash = boardHash();
    history.replaceState(null, "", lastBoardHash);
  }
  function filterNote(r) {
    if (r.confidence === "confirmed") return "On the 40-protocol watchlist. The snapshot records no token for this protocol: gecko_id, symbol and mcap_usd are all null, and it is not a wrapped, staked, liquid, receipt or bridge product of a protocol whose token trades.";
    if (r.confidence === "likely") return "Records no token in the snapshot (gecko_id, symbol and mcap_usd all null) and is not a wrapped, staked, liquid, receipt or bridge product of a protocol whose token trades.";
    return "Records no token, but the snapshot gives no house-certified reason to fully trust it yet: it sits above the watchlist floor without being on the watchlist, or it carries a soft signal. Verify it first — its farm plan starts with a verify-first step.";
  }
  function tvlChart(r) {
    var w = 560, h = 170, padL = 52, padR = 20, padT = 26, padB = 34;
    var innerW = w - padL - padR, innerH = h - padT - padB;
    var x1 = padL + 30, x2 = padL + innerW - 30;
    if (typeof r.change_7d !== "number") {
      var y0 = padT + innerH / 2;
      return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="TVL today ' + esc(fmtUsd(r.tvl_usd)) + '; 7-day change not recorded">' +
        '<circle cx="' + (w / 2) + '" cy="' + y0 + '" r="6" fill="#22d3ee"/>' +
        '<text x="' + (w / 2) + '" y="' + (y0 - 16) + '" text-anchor="middle" fill="#d8e0d5" font-family="monospace" font-size="14">' + esc(fmtUsd(r.tvl_usd)) + '</text>' +
        '<text x="' + (w / 2) + '" y="' + (h - 10) + '" text-anchor="middle" fill="#8a9784" font-size="12">TVL today — 7-day change not recorded in the snapshot</text></svg>' +
        '<p class="chart-note">The snapshot carries no time series, only the current TVL and the 7-day change. The change is not recorded for this protocol, so there is no earlier point to plot.</p>';
    }
    var prev = r.tvl_usd / (1 + r.change_7d / 100);
    var lo = Math.min(prev, r.tvl_usd), hi = Math.max(prev, r.tvl_usd);
    var span = hi - lo;
    if (span <= 0) span = hi * 0.01;
    var yLo = lo - span * 0.25, yHi = hi + span * 0.25;
    var y = function (v) { return padT + (1 - (v - yLo) / (yHi - yLo)) * innerH; };
    var y1 = y(prev), y2 = y(r.tvl_usd);
    return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="TVL 7 days ago ' + esc(fmtUsd(prev)) + ', TVL today ' + esc(fmtUsd(r.tvl_usd)) + ', 7-day change ' + esc(pct(r.change_7d)) + '">' +
      '<line x1="' + x1 + '" y1="' + y1.toFixed(1) + '" x2="' + x2 + '" y2="' + y2.toFixed(1) + '" stroke="#22d3ee" stroke-width="2"/>' +
      '<circle cx="' + x1 + '" cy="' + y1.toFixed(1) + '" r="5" fill="#22d3ee"/>' +
      '<circle cx="' + x2 + '" cy="' + y2.toFixed(1) + '" r="5" fill="#4ade80"/>' +
      '<text x="' + x1 + '" y="' + (y1 - 12).toFixed(1) + '" text-anchor="middle" fill="#d8e0d5" font-family="monospace" font-size="13">' + esc(fmtUsd(prev)) + '</text>' +
      '<text x="' + x2 + '" y="' + (y2 - 12).toFixed(1) + '" text-anchor="middle" fill="#d8e0d5" font-family="monospace" font-size="13">' + esc(fmtUsd(r.tvl_usd)) + '</text>' +
      '<text x="' + x1 + '" y="' + (h - 10) + '" text-anchor="middle" fill="#8a9784" font-size="12">7 days ago (derived)</text>' +
      '<text x="' + x2 + '" y="' + (h - 10) + '" text-anchor="middle" fill="#8a9784" font-size="12">Today, ' + esc(META.asOf) + '</text></svg>' +
      '<p class="chart-note">TVL 7 days ago is derived from 7d change: TVL / (1 + change), ' + esc(pct(r.change_7d)) + ' for this protocol. The snapshot carries no time series, so no other history exists to plot.</p>';
  }
  function fmtMult(v) {
    if (v >= 100) return String(Math.round(v));
    if (v >= 10) return v.toFixed(1);
    if (v >= 1) return v.toFixed(2);
    if (v >= 0.01) return String(Number(v.toFixed(3)));
    return String(Number(v.toFixed(4)));
  }
  // Log-scale peer plot for one protocol: the FDV/TVL multiples
  // actually used for this row (dots), the peer median or, for
  // curator rows, the fee-proxy assumption (dashed line), and this
  // protocol's implied multiple (white diamond). Curator rows use no
  // peers: their dots are the tokened curator-category ratios from
  // the snapshot, shown as context only and labelled as such.
  function peerPlotHtml(r) {
    // Height 160 (was 196): the dots occupy only a +/-10 band around
    // the middle and the labels sit at the edges, so the taller box
    // was mostly empty space. 160 keeps every element with clear
    // spacing and lets a 1440-tall detail screenshot reach the farm
    // plan header below the plot.
    var w = 560, h = 160, padL = 48, padR = 18, padT = 34, padB = 46;
    var innerW = w - padL - padR, innerH = h - padT - padB;
    var implied = r.implied_value_usd / r.tvl_usd;
    var isCurator = r.peer_level === "curator";
    var dots = isCurator ? (META.curatorContextMultiples || []) : r.comparables.peerMultiples;
    var refVal = isCurator ? 0.10 : r.comparables.multipleMedian;
    var refLabel = isCurator ? "fee-proxy assumption 0.10" : "peer median " + fmtMult(refVal);
    var all = dots.concat([implied, refVal]);
    var mn = Math.min.apply(null, all), mx = Math.max.apply(null, all);
    var llo = Math.log10(mn) - 0.3, lhi = Math.log10(mx) + 0.3;
    if (lhi - llo < 0.7) { var mc = (llo + lhi) / 2; llo = mc - 0.35; lhi = mc + 0.35; }
    var x = function (v) { return padL + (Math.log10(v) - llo) / (lhi - llo) * innerW; };
    var midY = padT + innerH / 2;
    var axisY = padT + innerH;
    var s = "";
    s += '<svg class="chart peer-plot" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Peer multiples, log scale: peers used, median or fee-proxy assumption, and this protocol’s implied multiple">';
    s += '<line x1="' + padL + '" y1="' + axisY + '" x2="' + (padL + innerW) + '" y2="' + axisY + '" stroke="#232b22" stroke-width="1"/>';
    // Axis ticks at fixed log-decade values (0.1, 0.3, 1, 3), only
    // those inside the plot domain. Tick labels are font-size 6 in
    // viewBox units: the SVG renders at ~2x (viewBox 560 wide shown
    // at ~1140px), so 6 renders at ~12px, matching .chart-note.
    var tickVals = [0.1, 0.3, 1, 3];
    for (var ti = 0; ti < tickVals.length; ti++) {
      var tv = tickVals[ti];
      if (Math.log10(tv) < llo || Math.log10(tv) > lhi) continue;
      var tx = x(tv);
      s += '<line x1="' + tx.toFixed(1) + '" y1="' + axisY + '" x2="' + tx.toFixed(1) + '" y2="' + (axisY + 5) + '" stroke="#5c6658" stroke-width="1"/>';
      s += '<text x="' + tx.toFixed(1) + '" y="' + (h - 8) + '" text-anchor="middle" fill="#8a9784" font-size="6">' + esc(String(tv)) + '</text>';
    }
    var rx = x(refVal);
    s += '<line x1="' + rx.toFixed(1) + '" y1="' + padT + '" x2="' + rx.toFixed(1) + '" y2="' + axisY + '" stroke="' + (isCurator ? '#fbbf24' : '#4ade80') + '" stroke-width="1.5" stroke-dasharray="5 4"/>';
    for (var i = 0; i < dots.length; i++) {
      var dx = x(dots[i]);
      var dy = midY + (i % 2 === 0 ? -10 : 10);
      s += '<circle cx="' + dx.toFixed(1) + '" cy="' + dy.toFixed(1) + '" r="5" fill="' + (isCurator ? '#8a9784' : '#22d3ee') + '"/>';
    }
    var ix = x(implied);
    var iy = midY;
    s += '<polygon points="' + ix.toFixed(1) + ',' + (iy - 8) + ' ' + (ix + 8).toFixed(1) + ',' + iy + ' ' + ix.toFixed(1) + ',' + (iy + 8) + ' ' + (ix - 8).toFixed(1) + ',' + iy + '" fill="#ffffff" stroke="#0a0d0b" stroke-width="1"/>';
    var lx = Math.max(72, Math.min(w - 72, ix));
    // Labels at font-size 6 in viewBox units (~12px rendered at the
    // ~2x display scale), matching the page's label typography
    // (.chart-note 12px) instead of the oversized 12 (~24px rendered).
    s += '<text x="' + lx.toFixed(1) + '" y="16" text-anchor="middle" fill="#d8e0d5" font-family="monospace" font-size="6">this protocol ' + esc(fmtMult(implied)) + '</text>';
    var rx2 = Math.max(72, Math.min(w - 72, rx));
    s += '<text x="' + rx2.toFixed(1) + '" y="' + (axisY + 20) + '" text-anchor="middle" fill="' + (isCurator ? '#fbbf24' : '#4ade80') + '" font-family="monospace" font-size="6">' + esc(refLabel) + '</text>';
    s += '</svg>';
    var note;
    if (isCurator) {
      note = 'No peer multiples are used for this row: the amber line is the fee-proxy assumption (0.10) — an ASSUMPTION, not a measurement. The grey dots are the actual FDV/TVL ratios of the ' + dots.length + ' tokened curator-category protocols that pass the near-dead filter — context only, not peers used. The white diamond is the implied multiple for this protocol (implied mid / TVL). Log scale.';
    } else if (r.comparables.medianFallback) {
      note = 'FDV/TVL multiples of all ' + dots.length + ' tokened protocols in this category — no k-nearest level had ≥5 peers, so the full-category median is used instead of a k-nearest peer set. Log scale — each dot is one category protocol; the green line is the category median; the white diamond is the implied multiple for this protocol (implied mid / TVL).';
    } else {
      note = 'FDV/TVL multiples of the ' + dots.length + ' peers actually used (' + esc(r.peer_level) + ' level, k-nearest by log TVL). Log scale — each dot is one peer; the green line is the peer median; the white diamond is the implied multiple for this protocol (implied mid / TVL).';
    }
    return s + '<p class="chart-note">' + note + '</p>';
  }
  function renderDetail(slug) {
    var r = null;
    ROWS.forEach(function (x) { if (x.slug === slug) r = x; });
    boardView.hidden = true;
    detailView.hidden = false;
    if (!r) {
      detailView.innerHTML = '<a class="back" href="' + esc(lastBoardHash) + '">\u2190 Back to board</a><h2>Protocol not found</h2><p>No ranked protocol has the slug "' + esc(slug) + '".</p>';
      document.title = "Not found — Token Launch Radar";
      window.scrollTo(0, 0);
      return;
    }
    var c = r.comparables;
    var flags = r.flags.map(function (f) {
      var cls = f === "curator-fee-proxy-assumption" ? "badge flag-assumption" : "badge";
      return '<span class="' + cls + '">' + esc(f) + '</span>';
    }).join(" ");
    var assumption = "";
    if (r.peer_level === "curator") {
      assumption = '<div class="assumption"><strong>ASSUMPTION, not a measurement:</strong> ' + esc(c.curatorAssumption.replace(/^ASSUMPTION, not a measurement: /, "")) + '</div>';
    }
    var change = typeof r.change_7d === "number" ? pct(r.change_7d) : "not recorded";
    var listed = r.listed_at ? esc(r.listed_at) : "not recorded";
    var age = typeof r.age_days === "number" ? fmtInt(r.age_days) + " days" : "not recorded";
    var steps = r.farm_steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    var risks = r.farm_plan.risks.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("");
    detailView.innerHTML =
      '<a class="back" href="' + esc(lastBoardHash) + '">\u2190 Back to board</a>' +
      '<h2>#' + r.rank + ' ' + esc(r.name) + '</h2>' +
      '<p class="sub">' + esc(r.slug) + ' · ' + esc(r.category || "") + ' · ' + esc(r.chains.join(", ")) + '</p>' +
      '<h3>TVL</h3>' + tvlChart(r) +
      '<h3>Valuation</h3>' +
      '<dl>' +
      '<dt>Implied value (mid)</dt><dd>' + fmtUsd(r.implied_value_usd) + ' (' + fmtInt(r.implied_value_usd) + ')</dd>' +
      '<dt>Implied range (low – high)</dt><dd>' + fmtUsd(r.implied_value_low_usd) + ' – ' + fmtUsd(r.implied_value_high_usd) + '</dd>' +
      '<dt>Implied range (log scale)</dt><dd>' + barHtml(r) + '<div class="chart-note">Low–high range — ' + (META.coverage * 100).toFixed(1) + '% backtest coverage (in-sample, calibrated on leave-one-out residuals).</div></dd>' +
      '<dt>TVL</dt><dd>' + fmtUsd(r.tvl_usd) + ' (' + fmtInt(r.tvl_usd) + ')</dd>' +
      '<dt>7-day change</dt><dd>' + change + '</dd>' +
      '<dt>Listed at</dt><dd>' + listed + '</dd>' +
      '<dt>Age at snapshot</dt><dd>' + age + '</dd>' +
      '<dt>Peer level used</dt><dd>' + esc(r.peer_level) + '</dd>' +
      '<dt>Peer category / chain</dt><dd>' + esc(c.peerCategory) + ' / ' + esc(c.peerChain) + '</dd>' +
      '<dt>Peer count</dt><dd>' + c.peerCount + '</dd>' +
      '<dt>Multiple (median / p25 / p75)</dt><dd>' + c.multipleMedian.toFixed(4) + ' / ' + c.multipleP25.toFixed(4) + ' / ' + c.multipleP75.toFixed(4) + '</dd>' +
      '<dt>Global multiple (median)</dt><dd>' + c.multipleGlobal.toFixed(4) + '</dd>' +
      '<dt>Launch likelihood</dt><dd>' + r.likelihood.toFixed(3) + '</dd>' +
      '<dt>Farm ease</dt><dd>' + r.ease.toFixed(3) + '</dd>' +
      '<dt>Rank score</dt><dd>' + fmtUsd(r.rank_score) + ' (' + fmtInt(r.rank_score) + ')</dd>' +
      '<dt>Confidence</dt><dd>' + esc(r.confidence) + '</dd>' +
      '</dl>' + assumption +
      '<h3>Peer multiples</h3>' + peerPlotHtml(r) +
      '<h3>Farm plan — ' + esc(r.farm_plan.playbook) + '</h3>' +
      '<p><strong>Cost:</strong> ' + esc(r.farm_plan.cost_range) + ' &nbsp; <strong>Effort:</strong> ' + esc(r.farm_plan.effort) + ' &nbsp; <strong>Cadence:</strong> ' + esc(r.farm_plan.cadence) + '</p>' +
      '<p><strong>Why this protocol:</strong> ' + esc(r.farm_plan.why_this_protocol) + '</p>' +
      '<ol class="steps">' + steps + '</ol>' +
      '<h3>Flags</h3><p>' + flags + '</p>' +
      '<h3>Why it passed the token filter</h3><p>' + esc(filterNote(r)) + '</p>' +
      '<h3>Risks</h3><ul class="risks">' + risks + '</ul>';
    document.title = esc(r.name) + " — Token Launch Radar";
    window.scrollTo(0, 0);
  }
  function showBoard() {
    detailView.hidden = true;
    boardView.hidden = false;
    document.title = "Token Launch Radar — Pre-token protocols ranked by implied launch value";
    renderBoard();
  }
  function readHash() {
    var h = location.hash || "";
    if (h.indexOf("#/protocol/") === 0) return { view: "detail", slug: decodeURIComponent(h.slice(11)) };
    var params = {};
    var m = h.match(/#\/board\?(.*)$/);
    if (m) {
      m[1].split("&").forEach(function (p) {
        var kv = p.split("=");
        if (kv[0]) params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
      });
    }
    return { view: "board", params: params };
  }
  function applyHash() {
    var parsed = readHash();
    if (parsed.view === "detail") {
      renderDetail(parsed.slug);
      return;
    }
    var p = parsed.params;
    state.q = p.q || "";
    state.cat = p.cat || "";
    state.chain = p.chain || "";
    state.tvl = p.tvl || "";
    state.conf = p.conf || "";
    state.effort = p.effort || "";
    state.sortKey = p.sort || "rank";
    state.sortDir = p.dir === "-1" ? -1 : 1;
    qInput.value = state.q;
    catSel.value = state.cat;
    chainSel.value = state.chain;
    tvlSel.value = state.tvl;
    confSel.value = state.conf;
    effortSel.value = state.effort;
    lastBoardHash = location.hash && location.hash !== "" ? location.hash : "#/board";
    showBoard();
  }
  function onFilterChange() {
    state.q = qInput.value;
    state.cat = catSel.value;
    state.chain = chainSel.value;
    state.tvl = tvlSel.value;
    state.conf = confSel.value;
    state.effort = effortSel.value;
    renderBoard();
    syncHash();
  }
  function clearFilters() {
    state.q = ""; state.cat = ""; state.chain = ""; state.tvl = ""; state.conf = ""; state.effort = "";
    state.sortKey = "rank"; state.sortDir = 1;
    qInput.value = ""; catSel.value = ""; chainSel.value = ""; tvlSel.value = ""; confSel.value = ""; effortSel.value = "";
    renderBoard();
    syncHash();
  }
  qInput.addEventListener("input", onFilterChange);
  [catSel, chainSel, tvlSel, confSel, effortSel].forEach(function (sel) { sel.addEventListener("change", onFilterChange); });
  document.getElementById("f-clear").addEventListener("click", clearFilters);
  document.getElementById("empty-clear").addEventListener("click", clearFilters);
  document.querySelectorAll("table.board thead th button").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var key = btn.getAttribute("data-sort");
      if (state.sortKey === key) state.sortDir = -state.sortDir;
      else { state.sortKey = key; state.sortDir = 1; }
      renderBoard();
      syncHash();
    });
  });
  window.addEventListener("hashchange", applyHash);
  applyHash();
})();
