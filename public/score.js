// CekDulu scoring — transparent, rule-based, and deliberately boring.
// Every deduction maps to one plain-language flag the UI can explain.
// This is a pre-swap checklist, not financial advice and not a guarantee.

const num = (v) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
};

export function isSolanaAddress(s) {
  return typeof s === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
}

/**
 * @param {object} raw  { info, token, pools, holders } — CoinGecko attributes
 *                      already unwrapped by the caller.
 * @returns {{score:number, grade:string, flags:Array, stats:object}}
 */
export function scoreToken(raw) {
  const info = raw.info || {};
  const token = raw.token || {};
  const pools = Array.isArray(raw.pools) ? raw.pools : [];
  const flags = [];
  let score = 100;
  const deduct = (points, level, key, detail) => {
    score -= points;
    flags.push({ level, key, points, detail });
  };
  const good = (key, detail) => flags.push({ level: "good", key, points: 0, detail });

  // Regulated stablecoins keep mint/freeze with the issuer by design.
  // That is issuer/peg risk, not a rug — score it differently, and only
  // when CoinGecko verified the token identity (copycats share symbols).
  const ISSUER_STABLES = new Set(["usd-coin", "tether", "dai", "usds", "paypal-usd", "first-digital-usd"]);
  const issuerStable = info.gt_verified === true && ISSUER_STABLES.has(info.coingecko_coin_id);

  // --- Authorities: can someone print more, or freeze your wallet? ---
  if (info.mint_authority === "yes" && issuerStable) deduct(3, "warn", "mintIssuer");
  else if (info.mint_authority === "yes") deduct(25, "bad", "mintYes");
  else if (info.mint_authority === "no") good("mintNo");
  else deduct(5, "warn", "mintUnknown");

  if (info.freeze_authority === "yes" && issuerStable) deduct(3, "warn", "freezeIssuer");
  else if (info.freeze_authority === "yes") deduct(20, "bad", "freezeYes");
  else if (info.freeze_authority === "no") good("freezeNo");
  else deduct(5, "warn", "freezeUnknown");

  if (info.is_honeypot === "yes") deduct(40, "bad", "honeypotYes");
  else if (info.is_honeypot === "no") good("honeypotNo");
  else deduct(3, "warn", "honeypotUnknown");

  // --- Liquidity: can you actually get out? ---
  const liquidity = num(token.total_reserve_in_usd);
  if (liquidity === null) deduct(10, "warn", "liqUnknown");
  else if (liquidity < 10_000) deduct(30, "bad", "liqTiny", liquidity);
  else if (liquidity < 50_000) deduct(20, "bad", "liqLow", liquidity);
  else if (liquidity < 250_000) deduct(12, "warn", "liqThin", liquidity);
  else if (liquidity < 1_000_000) deduct(6, "warn", "liqOk", liquidity);
  else good("liqDeep", liquidity);

  // --- Holder concentration ---
  const dist = info.holders?.distribution_percentage || {};
  const top10 = num(dist.top_10);
  if (top10 === null) deduct(6, "warn", "top10Unknown");
  else if (top10 > 65) deduct(22, "bad", "top10Extreme", top10);
  else if (top10 > 50) deduct(16, "bad", "top10High", top10);
  else if (top10 > 35) deduct(8, "warn", "top10Mid", top10);
  else if (top10 > 25) deduct(4, "warn", "top10Some", top10);
  else good("top10Spread", top10);

  const holderCount = num(info.holders?.count);
  if (holderCount === null) deduct(5, "warn", "holdersUnknown");
  else if (holderCount < 100) deduct(15, "bad", "holdersFew", holderCount);
  else if (holderCount < 1_000) deduct(10, "warn", "holdersLow", holderCount);
  else if (holderCount < 10_000) deduct(5, "warn", "holdersMid", holderCount);
  else good("holdersMany", holderCount);

  const devPct = num(info.developer_holding_percentage);
  if (devPct !== null && devPct > 10) deduct(12, "bad", "devHigh", devPct);
  else if (devPct !== null && devPct > 5) deduct(6, "warn", "devMid", devPct);

  // --- Pool age (oldest of the top pools CoinGecko returns) ---
  const poolTimes = pools
    .map((p) => Date.parse(p.pool_created_at || ""))
    .filter(Number.isFinite);
  const oldestPoolAt = poolTimes.length ? Math.min(...poolTimes) : null;
  const poolAgeDays =
    oldestPoolAt === null ? null : (Date.now() - oldestPoolAt) / 86_400_000;
  const establishedSize = (liquidity || 0) >= 1_000_000 && (holderCount || 0) >= 10_000;
  if (poolAgeDays === null) deduct(6, "warn", "ageUnknown");
  else if (poolAgeDays < 30 && establishedSize) good("agePoolsRotate", poolAgeDays);
  else if (poolAgeDays < 1) deduct(15, "bad", "ageNew", poolAgeDays);
  else if (poolAgeDays < 7) deduct(10, "warn", "ageWeek", poolAgeDays);
  else if (poolAgeDays < 30) deduct(5, "warn", "ageMonth", poolAgeDays);
  else good("ageOld", poolAgeDays);

  // --- CoinGecko GT Score ---
  const gt = num(info.gt_score);
  if (gt === null) deduct(5, "warn", "gtUnknown");
  else if (gt < 30) deduct(12, "bad", "gtLow", gt);
  else if (gt < 50) deduct(6, "warn", "gtMid", gt);
  else good("gtOk", gt);

  if (info.gt_verified === false) deduct(4, "warn", "notVerified");
  else if (info.gt_verified === true) good("verified");

  // --- Trading behaviour in the top pools (24h) ---
  let buys = 0, sells = 0, poolVol24 = 0;
  for (const p of pools) {
    buys += num(p.transactions?.h24?.buys) || 0;
    sells += num(p.transactions?.h24?.sells) || 0;
    poolVol24 += num(p.volume_usd?.h24) || 0;
  }
  const txTotal = buys + sells;
  const sellShare = txTotal > 0 ? sells / txTotal : null;
  if (sellShare !== null && txTotal >= 20 && sellShare > 0.70)
    deduct(6, "warn", "sellHeavy", sellShare);
  else if (sellShare !== null && txTotal >= 20 && sellShare > 0.60)
    deduct(3, "warn", "sellMore", sellShare);
  else if (txTotal >= 20) good("flowBalanced", sellShare);

  const vol24 = num(token.volume_usd?.h24) ?? (poolVol24 || null);
  if (liquidity && vol24 !== null && liquidity > 0) {
    const churn = vol24 / liquidity;
    if (churn > 3) deduct(8, "warn", "churnHigh", churn);
    else if (churn < 0.01) deduct(4, "warn", "churnLow", churn);
  }

  const change24 = num(pools[0]?.price_change_percentage?.h24);
  if (change24 !== null && Math.abs(change24) > 50)
    deduct(8, "warn", "swingBig", change24);
  else if (change24 !== null && Math.abs(change24) > 25)
    deduct(4, "warn", "swingMid", change24);

  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade =
    score >= 80 ? "established" : score >= 60 ? "caution" : score >= 40 ? "risky" : "highRisk";

  // Worst flags first, good news last.
  const order = { bad: 0, warn: 1, good: 2 };
  flags.sort((a, b) => order[a.level] - order[b.level] || b.points - a.points);

  return {
    score,
    grade,
    flags,
    stats: {
      liquidity,
      top10,
      holderCount,
      poolAgeDays,
      gtScore: gt,
      buys24: buys,
      sells24: sells,
      sellShare,
      volume24: vol24,
      change24,
      devPct,
      priceUsd: num(token.price_usd),
      marketCapUsd: num(token.market_cap_usd),
      fdvUsd: num(token.fdv_usd),
    },
  };
}

/**
 * Rough constant-product price-impact estimate for a swap of `amountUsd`
 * against a pool holding `reserveUsd` in total (both sides).
 * Labelled as an estimate in the UI — real routing/aggregators differ.
 */
export function estimateImpact(amountUsd, reserveUsd) {
  if (!amountUsd || !reserveUsd || amountUsd <= 0 || reserveUsd <= 0) return null;
  const side = reserveUsd / 2;
  const impactPct = (amountUsd / (side + amountUsd)) * 100;
  return { impactPct, receivedUsd: amountUsd * (1 - impactPct / 100) };
}
