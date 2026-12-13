// CekDulu server — zero dependencies, Node >= 18.
// Serves the static UI and proxies CoinGecko so the API key stays server-side.
//   COINGECKO_API_KEY=CG-... node server.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const PORT = Number(process.env.PORT || 3000);
const KEY = process.env.COINGECKO_API_KEY || "";
const CG = "https://pro-api.coingecko.com/api/v3";
const ADDRESS_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

// Tiny in-memory cache: a check is 3 CoinGecko calls, cache each URL 60s.
const cache = new Map();
async function cg(path) {
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < 60_000) return hit.data;
  const res = await fetch(CG + path, {
    headers: { "x-cg-pro-api-key": KEY, accept: "application/json" },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.status?.error_message || `CoinGecko ${res.status}`);
    err.status = res.status;
    throw err;
  }
  cache.set(path, { at: Date.now(), data });
  return data;
}

function json(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function handleCheck(res, address) {
  if (!ADDRESS_RE.test(address)) return json(res, 400, { error: "invalid_address" });
  if (!KEY) return json(res, 503, { error: "no_api_key" });
  try {
    const [info, token, holders] = await Promise.all([
      cg(`/onchain/networks/solana/tokens/${address}/info`),
      cg(`/onchain/networks/solana/tokens/${address}?include=top_pools`),
      cg(`/onchain/networks/solana/tokens/${address}/top_holders?holders=10`).catch(
        () => null, // top holders is Analyst+; degrade gracefully without it
      ),
    ]);
    json(res, 200, { info, token, holders, checkedAt: new Date().toISOString() });
  } catch (e) {
    json(res, e.status === 404 ? 404 : 502, {
      error: e.status === 404 ? "token_not_found" : "upstream_error",
      detail: e.message,
    });
  }
}

async function handleTrending(res) {
  if (!KEY) return json(res, 503, { error: "no_api_key" });
  try {
    json(res, 200, await cg("/onchain/networks/solana/trending_pools"));
  } catch (e) {
    json(res, 502, { error: "upstream_error", detail: e.message });
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/health") return json(res, 200, { ok: true, keyConfigured: Boolean(KEY) });
  if (url.pathname === "/api/check") return handleCheck(res, url.searchParams.get("address") || "");
  if (url.pathname === "/api/trending") return handleTrending(res);

  const rel = url.pathname === "/" ? "index.html" : normalize(url.pathname).replace(/^\/+/, "");
  if (rel.includes("..")) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(join(ROOT, rel));
    res.writeHead(200, { "content-type": MIME[extname(rel)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`CekDulu on http://localhost:${PORT} (CoinGecko key ${KEY ? "configured" : "MISSING — set COINGECKO_API_KEY"})`);
});
