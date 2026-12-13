import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreToken, estimateImpact, isSolanaAddress } from "../public/score.js";

const established = {
  info: {
    mint_authority: "no", freeze_authority: "no", is_honeypot: "no",
    gt_score: 82, gt_verified: true, developer_holding_percentage: "0",
    holders: { count: 250000, distribution_percentage: { top_10: "18.5" } },
  },
  token: { total_reserve_in_usd: "5000000", volume_usd: { h24: "900000" }, price_usd: "1.2" },
  pools: [{
    pool_created_at: "2024-01-01T00:00:00Z",
    transactions: { h24: { buys: 500, sells: 480 } },
    volume_usd: { h24: "900000" },
    price_change_percentage: { h24: "2.5" },
  }],
};

test("established token scores high with mostly good flags", () => {
  const r = scoreToken(established);
  assert.ok(r.score >= 90, `score ${r.score}`);
  assert.equal(r.grade, "established");
});

test("rug-shaped token scores low and explains why", () => {
  const r = scoreToken({
    info: {
      mint_authority: "yes", freeze_authority: "yes", is_honeypot: "unknown",
      gt_score: 12, gt_verified: false, developer_holding_percentage: "22",
      holders: { count: 40, distribution_percentage: { top_10: "88" } },
    },
    token: { total_reserve_in_usd: "3000", volume_usd: { h24: "20000" } },
    pools: [{
      pool_created_at: new Date().toISOString(),
      transactions: { h24: { buys: 10, sells: 90 } },
      volume_usd: { h24: "20000" },
      price_change_percentage: { h24: "-80" },
    }],
  });
  assert.ok(r.score < 40, `score ${r.score}`);
  assert.equal(r.grade, "highRisk");
  const keys = r.flags.map((f) => f.key);
  for (const k of ["mintYes", "freezeYes", "liqTiny", "top10Extreme"]) assert.ok(keys.includes(k), k);
});

test("missing data degrades, never crashes", () => {
  const r = scoreToken({ info: {}, token: {}, pools: [] });
  assert.ok(r.score >= 0 && r.score < 80);
});

test("impact estimate grows with size vs pool", () => {
  const small = estimateImpact(100, 1_000_000);
  const big = estimateImpact(100_000, 1_000_000);
  assert.ok(small.impactPct < 0.1);
  assert.ok(big.impactPct > 10);
  assert.equal(estimateImpact(100, 0), null);
});

test("address validation", () => {
  assert.ok(isSolanaAddress("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"));
  assert.ok(!isSolanaAddress("0x1234"));
  assert.ok(!isSolanaAddress("not an address!!"));
});
