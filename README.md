# CekDulu — check a Solana token before you swap

**Long Tail Hackathon (Superteam × CoinGecko) · Consumer Apps track · built 1–15 Dec 2026**

Someone in a group chat drops a token address and says "buy now". A normal person has
no way to tell a real project from a rug in the two minutes before FOMO wins.
CekDulu is that check: paste a Solana mint address, get a **0–100 check score with
every deduction explained in plain language** — English or Bahasa Indonesia —
powered entirely by live CoinGecko onchain data. No wallet connection, no signing,
read-only.

![CekDulu checking BONK](docs/screenshot-bonk.png)

## What it checks

- **Can someone print or freeze it?** Mint authority, freeze authority, honeypot signal.
- **Can you get out?** Total liquidity across pools, plus a *"what if I swap this
  much?"* price-impact estimate against the deepest pool.
- **Who holds it?** Holder count, top-10 concentration bar (top 10 / 11–20 / 21–40 /
  everyone else), developer holding, and the top-10 holder table (Analyst endpoint).
- **Is it brand new?** Oldest top-pool age — with a correction for established tokens
  whose top pools simply rotated.
- **Is everyone selling?** 24h buy/sell flow and volume-vs-liquidity churn in the top
  pools, 24h price swing, CoinGecko GT Score and verified-info status.
- **Issuer stablecoins are scored honestly:** a verified USDC keeps mint/freeze with
  Circle by design, so CekDulu flags *issuer/peg risk* instead of screaming "rug" —
  and only when CoinGecko verified the token identity, so symbol copycats don't get
  the pass.
- **Discovery:** trending Solana pools on the home screen — tap one to run the check
  people skip before buying the hype.
- **Compare mode:** two tokens side by side. Shareable `?token=<mint>` links,
  recent checks, Solscan links, mobile-first layout.

![A concentrated token, flagged](docs/screenshot-pippin.png)
![Bahasa Indonesia on mobile](docs/screenshot-mobile-id.png)

## How CoinGecko API is used

CoinGecko data is the product — every number on screen comes from these endpoints
(network `solana`, base `https://pro-api.coingecko.com/api/v3`):

| Screen element | Endpoint |
|---|---|
| Mint/freeze authority, honeypot, GT Score, verified info, holder count + distribution, developer holding | `GET /onchain/networks/solana/tokens/{address}/info` |
| Price, market cap, total liquidity, 24h volume, top pools (reserve, volume, buys/sells, pool age, price change) | `GET /onchain/networks/solana/tokens/{address}?include=top_pools` |
| Top-10 holders table (Analyst plan) | `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=10` |
| Trending pools discovery strip | `GET /onchain/networks/solana/trending_pools` |

The scoring engine (`public/score.js`) is transparent and unit-tested: start at 100,
deduct for live mint authority (−25), freeze authority (−20), honeypot signal (−40),
thin liquidity (up to −30), top-10 concentration (up to −22), few holders, new pools,
sell pressure, churn, wild swings and low GT Score. Every deduction renders as a
plain-language flag next to the score. Data is attributed "Data by CoinGecko API"
wherever it appears.

## How Solana is used

CekDulu is built specifically for Solana consumer behaviour: it validates Solana
base58 mint addresses, reads Solana onchain token/pool/holder data (network id
`solana`), understands Solana-specific authorities (mint/freeze), links out to Solscan
for the mint and holder wallets, and its examples/trending feed are Solana tokens and
pools. It is deliberately read-only — the safest consumer flow is *check first, then
decide in your own wallet* — so it never asks anyone to connect or sign.

## Run it

Requires Node ≥ 18. No dependencies, nothing to install.

```bash
cp .env.example .env        # put your CoinGecko key in .env (never commit it)
export $(cat .env | xargs)  # or: COINGECKO_API_KEY=CG-... node server.mjs
npm start                   # http://localhost:3000
npm test                    # scoring-engine unit tests
```

The server proxies CoinGecko so the key never reaches the browser, caches each
upstream call for 60 seconds, and degrades gracefully if the Analyst-only
top-holders endpoint is unavailable on your plan.

**Static demo mode:** host `public/` anywhere static (e.g. GitHub Pages) and the app
switches to bring-your-own-key: visitors paste their own CoinGecko key, which stays
in session storage and is sent only to CoinGecko (its API allows CORS).

## Architecture

```
public/index.html   UI shell (EN/ID i18n via data-i18n)
public/app.js       fetch, render, compare, trending, swap-size estimator
public/score.js     pure scoring engine (shared by UI + tests)
public/style.css    mobile-first dark UI, no framework
server.mjs          zero-dependency Node server + CoinGecko proxy/cache
test/score.test.mjs unit tests: established token, rug-shaped token, missing data
```

## Honest limits

- A check score is a checklist, not financial advice and not a safety guarantee.
  Always verify the mint address from the project's official channels.
- Honeypot status is often "unknown" for Solana tokens; only a small test sell proves it.
- Top-holder shares can include pool/program accounts, which inflates concentration
  for wrapped/liquid-staking-style tokens.
- The swap-impact number is a constant-product estimate against one pool, before
  fees and routing; aggregators may do better or worse.

## Built during the hackathon

New project, built from scratch during the Long Tail build window (Dec 2026) for the
Consumer Apps track. The pre-swap check idea is one of the track's suggested prompts;
the scoring model, bilingual plain-language explanations, stablecoin-aware authority
handling, swap-size estimator, compare mode and trending discovery are original work.

MIT licensed. Data by CoinGecko API.
