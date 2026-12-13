import { scoreToken, estimateImpact, isSolanaAddress } from "./score.js";

const $ = (s) => document.querySelector(s);
const CG = "https://pro-api.coingecko.com/api/v3";
let lang = new URLSearchParams(location.search).get("lang") || localStorage.getItem("cekdulu-lang") || "en";
if (!["en","id"].includes(lang)) lang = "en";
let serverMode = false;
let current = null; // {address, raw, scored}

const T = {
  en: {
    tagline: "Check before you swap · Solana",
    heroTitle: "Someone sent you a token?<br>Check it before you swap.",
    heroSub: "Paste a Solana token address. CekDulu reads live CoinGecko onchain data — liquidity, who can print or freeze it, how concentrated holders are, pool age and sell pressure — and explains it in plain language. No wallet connection, no signing, read-only.",
    placeholder: "Paste Solana token mint address…", checkBtn: "Check token", tryLabel: "Try:",
    byokText: "This is the static demo. Paste your own CoinGecko API key to run checks — it stays in this browser tab (session storage) and is sent only to CoinGecko. Judges: your Analyst hackathon key works here.",
    byokBtn: "Use my key", trendingTitle: "Trending Solana pools right now",
    trendingSub: "Tap one to run the same check people skip before buying the hype.",
    copy: "Copy", share: "Copy check link", scoreLabel: "check score / 100",
    whyTitle: "Why this score — every flag, explained", numbersTitle: "The numbers",
    concTitle: "Who holds it?", swapTitle: "“What if I swap this much?”",
    swapSub: "Rough price-impact estimate against the deepest pool. Thin liquidity means your own buy moves the price — and your exit, too.",
    swapAmount: "Swap amount (USD)", poolsTitle: "Top pools", colPool: "Pool", colLiq: "Liquidity",
    colVol: "Volume 24h", colTx: "Buys / sells 24h", colAge: "Pool created", colChange: "Price 24h",
    holdersTitle: "Top holders", colWallet: "Wallet", colShare: "Share", colValue: "Value",
    compareTitle: "Compare with another token", compareBtn: "Compare",
    howTitle: "How the score works",
    howText: "Start at 100. Deduct for things that hurt real buyers: a live mint authority (−25), freeze authority (−20), honeypot signal (−40), thin liquidity (up to −30), top-10 holders owning most of the supply (up to −20), very few holders, a brand-new pool, heavy sell pressure, wild 24h swings and a low CoinGecko GT Score. Every deduction is listed above the score — nothing is a black box. It is a checklist, not financial advice: a high score never makes a token “safe”, and always verify the mint address from the project's official channels.",
    footerBuilt: "Built during the Long Tail Hackathon (Superteam × CoinGecko), 1–15 Dec 2026.",
    checking: "Checking live CoinGecko data…", invalid: "That doesn't look like a Solana address (32–44 base58 characters).",
    notFound: "CoinGecko has no Solana token with that address. Double-check the mint — copycats use look-alike addresses.",
    needKey: "Add your CoinGecko API key above to run checks in this static demo.",
    upstream: "CoinGecko request failed. Try again in a moment.",
    recent: "Recent checks:", copied: "Copied.",
    grades: { established: "Established signals", caution: "Mostly OK — still check", risky: "Risky", highRisk: "High risk" },
    summaries: {
      established: "The onchain signals look established. That is not a guarantee — still verify this mint is the project's official one before swapping.",
      caution: "No single deal-breaker, but there are flags worth reading below before you swap.",
      risky: "Several risk flags. Only swap money you can afford to lose entirely — and read every flag below first.",
      highRisk: "Strong risk flags. This is exactly the kind of token people regret buying in a hurry.",
    },
    checkedAt: (t) => `Checked ${t} · Data by CoinGecko API`,
    stats: { price: "Price", mcap: "Market cap", liq: "Liquidity (all pools)", vol: "Volume 24h",
      holders: "Holders", gt: "CoinGecko GT Score", age: "Oldest top pool", flow: "Buys / sells 24h (top pools)" },
    conc: ["Top 10", "11–20", "21–40", "Everyone else"],
    swapOut: (amt, pct, recv) => `Swapping <b>${amt}</b> would move the price about <b>${pct}%</b> against you in the deepest pool — you'd receive roughly <b>${recv}</b> worth, before fees. Selling later faces the same wall in reverse.`,
    swapNone: "No pool liquidity data to estimate against.",
    flags: {
      mintIssuer: "This is a verified issuer stablecoin: the issuer keeps mint authority by design. The risk is the issuer and the peg, not a rug pull.",
      freezeIssuer: "The issuer can freeze stablecoin balances (compliance). Again: issuer risk, not a rug — but not censorship-proof either.",
      agePoolsRotate: (v) => `Top pools are recent (${v}) but liquidity and holder count are established — big tokens rotate pools.`,
      mintYes: "Mint authority is still live — whoever holds it can print unlimited new tokens and dilute you.",
      mintNo: "Mint authority is renounced — nobody can print more of this token.",
      mintUnknown: "Mint authority status is unknown — treat supply as not fully verified.",
      freezeYes: "Freeze authority is live — your tokens could be frozen in your wallet.",
      freezeNo: "Freeze authority is renounced — nobody can freeze your tokens.",
      freezeUnknown: "Freeze authority status is unknown.",
      honeypotYes: "Honeypot signal: buying may work while selling is blocked. Avoid.",
      honeypotNo: "No honeypot signal — selling appears possible.",
      honeypotUnknown: "Honeypot status is unconfirmed (common for Solana tokens) — a small test sell is the only proof.",
      liqTiny: (v) => `Liquidity is only ${v} — exiting any real amount will crash the price.`,
      liqLow: (v) => `Liquidity is low (${v}) — exits will move the price a lot.`,
      liqThin: (v) => `Liquidity is thin (${v}) — keep swap size small relative to the pool.`,
      liqOk: (v) => `Liquidity is moderate (${v}).`,
      liqDeep: (v) => `Deep liquidity (${v}) — normal swap sizes won't move the price much.`,
      liqUnknown: "Liquidity data is missing.",
      top10Extreme: (v) => `Top 10 wallets hold ${v}% of supply — one seller can dump the price.`,
      top10High: (v) => `Top 10 wallets hold ${v}% — heavy concentration risk.`,
      top10Mid: (v) => `Top 10 wallets hold ${v}% — noticeable concentration.`,
      top10Some: (v) => `Top 10 wallets hold ${v}%.`,
      top10Spread: (v) => `Supply is spread out — top 10 hold only ${v}%.`,
      top10Unknown: "Holder concentration data is missing.",
      holdersFew: (v) => `Only ${v} holders — almost nobody holds this yet.`,
      holdersLow: (v) => `Only ${v} holders — a very small crowd.`,
      holdersMid: (v) => `${v} holders — still a small crowd.`,
      holdersMany: (v) => `${v} holders — a broad holder base.`,
      holdersUnknown: "Holder count is missing.",
      devHigh: (v) => `The developer wallet still holds ${v}%.`,
      devMid: (v) => `The developer wallet holds ${v}%.`,
      ageNew: (v) => `The oldest top pool is ${v} old — brand new, no track record.`,
      ageWeek: (v) => `The oldest top pool is only ${v} old.`,
      ageMonth: (v) => `The oldest top pool is ${v} old.`,
      ageOld: (v) => `Pools have traded for ${v} — some track record.`,
      ageUnknown: "Pool age is unknown.",
      gtLow: (v) => `CoinGecko GT Score is low (${v}/100).`,
      gtMid: (v) => `CoinGecko GT Score is middling (${v}/100).`,
      gtOk: (v) => `CoinGecko GT Score is solid (${v}/100).`,
      gtUnknown: "No CoinGecko GT Score yet.",
      verified: "Token info is verified on GeckoTerminal/CoinGecko.",
      notVerified: "Token info is not verified — name/logo could be imitating a real project.",
      sellHeavy: (v) => `Sell pressure is heavy: ${v} of 24h top-pool trades are sells.`,
      sellMore: (v) => `Sells are outnumbering buys (${v} of 24h trades).`,
      flowBalanced: (v) => `Buy/sell flow looks balanced (${v} sells in 24h).`,
      churnHigh: (v) => `24h volume is ${v}× the liquidity — churny, possibly wash-traded.`,
      churnLow: () => "Barely any trading in 24h relative to liquidity — could be abandoned.",
      swingBig: (v) => `Price swung ${v} in 24h — extreme volatility.`,
      swingMid: (v) => `Price moved ${v} in 24h — volatile.`,
    },
  },
  id: {
    tagline: "Cek dulu sebelum swap · Solana",
    heroTitle: "Dikasih alamat token?<br>Cek dulu sebelum swap.",
    heroSub: "Tempel alamat token Solana. CekDulu membaca data onchain CoinGecko langsung — likuiditas, siapa yang bisa mencetak/membekukan token, konsentrasi holder, umur pool, dan tekanan jual — lalu menjelaskannya dengan bahasa sederhana. Tanpa konek wallet, tanpa tanda tangan, hanya baca.",
    placeholder: "Tempel alamat mint token Solana…", checkBtn: "Cek token", tryLabel: "Coba:",
    byokText: "Ini demo statis. Tempel API key CoinGecko kamu untuk menjalankan cek — key hanya tersimpan di tab browser ini (session storage) dan hanya dikirim ke CoinGecko.",
    byokBtn: "Pakai key saya", trendingTitle: "Pool Solana yang sedang trending",
    trendingSub: "Ketuk satu untuk menjalankan cek yang sering dilewatkan orang sebelum ikut hype.",
    copy: "Salin", share: "Salin link cek", scoreLabel: "skor cek / 100",
    whyTitle: "Kenapa skornya segini — semua tanda, dijelaskan", numbersTitle: "Angka-angkanya",
    concTitle: "Siapa yang memegang?", swapTitle: "“Kalau saya swap segini?”",
    swapSub: "Perkiraan kasar dampak harga terhadap pool terdalam. Likuiditas tipis berarti pembelianmu sendiri menggerakkan harga — begitu juga saat keluar.",
    swapAmount: "Jumlah swap (USD)", poolsTitle: "Pool teratas", colPool: "Pool", colLiq: "Likuiditas",
    colVol: "Volume 24j", colTx: "Beli / jual 24j", colAge: "Pool dibuat", colChange: "Harga 24j",
    holdersTitle: "Holder terbesar", colWallet: "Wallet", colShare: "Porsi", colValue: "Nilai",
    compareTitle: "Bandingkan dengan token lain", compareBtn: "Bandingkan",
    howTitle: "Cara skor dihitung",
    howText: "Mulai dari 100. Dikurangi untuk hal yang merugikan pembeli: mint authority masih hidup (−25), freeze authority (−20), sinyal honeypot (−40), likuiditas tipis (s.d. −30), 10 holder terbesar menguasai suplai (s.d. −20), holder sangat sedikit, pool baru lahir, tekanan jual berat, ayunan harga 24 jam liar, dan GT Score CoinGecko rendah. Setiap pengurangan tercantum di atas — tidak ada kotak hitam. Ini daftar cek, bukan saran keuangan: skor tinggi tidak pernah membuat token “aman”, dan selalu verifikasi alamat mint dari kanal resmi proyeknya.",
    footerBuilt: "Dibangun selama Long Tail Hackathon (Superteam × CoinGecko), 1–15 Des 2026.",
    checking: "Mengecek data CoinGecko langsung…", invalid: "Itu bukan alamat Solana (32–44 karakter base58).",
    notFound: "CoinGecko tidak punya token Solana dengan alamat itu. Periksa lagi mint-nya — peniru memakai alamat mirip.",
    needKey: "Masukkan API key CoinGecko di atas untuk menjalankan cek di demo statis ini.",
    upstream: "Permintaan ke CoinGecko gagal. Coba lagi sebentar.",
    recent: "Cek terakhir:", copied: "Tersalin.",
    grades: { established: "Sinyal mapan", caution: "Umumnya OK — tetap cek", risky: "Berisiko", highRisk: "Risiko tinggi" },
    summaries: {
      established: "Sinyal onchain-nya terlihat mapan. Itu bukan jaminan — tetap verifikasi mint ini resmi dari proyeknya sebelum swap.",
      caution: "Tidak ada satu tanda fatal, tapi ada tanda yang wajib dibaca di bawah sebelum swap.",
      risky: "Beberapa tanda risiko. Swap hanya uang yang rela hilang seluruhnya — dan baca semua tandanya dulu.",
      highRisk: "Tanda risiko kuat. Ini persis jenis token yang disesali orang karena beli terburu-buru.",
    },
    checkedAt: (t) => `Dicek ${t} · Data by CoinGecko API`,
    stats: { price: "Harga", mcap: "Kapitalisasi pasar", liq: "Likuiditas (semua pool)", vol: "Volume 24j",
      holders: "Holder", gt: "GT Score CoinGecko", age: "Pool teratas tertua", flow: "Beli / jual 24j (pool teratas)" },
    conc: ["10 terbesar", "11–20", "21–40", "Sisanya"],
    swapOut: (amt, pct, recv) => `Swap <b>${amt}</b> akan menggerakkan harga sekitar <b>${pct}%</b> melawanmu di pool terdalam — kamu menerima kira-kira <b>${recv}</b>, sebelum biaya. Menjual nanti menghadapi dinding yang sama dari arah sebaliknya.`,
    swapNone: "Tidak ada data likuiditas pool untuk perkiraan.",
    flags: {
      mintIssuer: "Ini stablecoin penerbit terverifikasi: penerbit memegang mint authority by design. Risikonya penerbit & peg, bukan rug pull.",
      freezeIssuer: "Penerbit bisa membekukan saldo stablecoin (kepatuhan). Sekali lagi: risiko penerbit, bukan rug — tapi juga tidak anti-sensor.",
      agePoolsRotate: (v) => `Pool teratas baru (${v}) tapi likuiditas & jumlah holder mapan — token besar memang berganti pool.`,
      mintYes: "Mint authority masih hidup — pemegangnya bisa mencetak token baru tanpa batas dan mengencerkan milikmu.",
      mintNo: "Mint authority sudah dilepas — tidak ada yang bisa mencetak token ini lagi.",
      mintUnknown: "Status mint authority tidak diketahui — suplai belum terverifikasi penuh.",
      freezeYes: "Freeze authority hidup — tokenmu bisa dibekukan di wallet.",
      freezeNo: "Freeze authority sudah dilepas — tidak ada yang bisa membekukan tokenmu.",
      freezeUnknown: "Status freeze authority tidak diketahui.",
      honeypotYes: "Sinyal honeypot: beli bisa, jual mungkin terblokir. Hindari.",
      honeypotNo: "Tidak ada sinyal honeypot — menjual tampaknya bisa.",
      honeypotUnknown: "Status honeypot belum terkonfirmasi (umum di Solana) — bukti satu-satunya adalah uji jual kecil.",
      liqTiny: (v) => `Likuiditas hanya ${v} — keluar dalam jumlah nyata akan menjatuhkan harga.`,
      liqLow: (v) => `Likuiditas rendah (${v}) — keluar akan sangat menggerakkan harga.`,
      liqThin: (v) => `Likuiditas tipis (${v}) — jaga ukuran swap kecil dibanding pool.`,
      liqOk: (v) => `Likuiditas sedang (${v}).`,
      liqDeep: (v) => `Likuiditas dalam (${v}) — swap normal tidak banyak menggerakkan harga.`,
      liqUnknown: "Data likuiditas tidak ada.",
      top10Extreme: (v) => `10 wallet terbesar memegang ${v}% suplai — satu penjual bisa menjatuhkan harga.`,
      top10High: (v) => `10 wallet terbesar memegang ${v}% — risiko konsentrasi berat.`,
      top10Mid: (v) => `10 wallet terbesar memegang ${v}% — konsentrasi terasa.`,
      top10Some: (v) => `10 wallet terbesar memegang ${v}%.`,
      top10Spread: (v) => `Suplai tersebar — 10 terbesar hanya memegang ${v}%.`,
      top10Unknown: "Data konsentrasi holder tidak ada.",
      holdersFew: (v) => `Hanya ${v} holder — hampir belum ada yang memegang.`,
      holdersLow: (v) => `Hanya ${v} holder — kerumunan sangat kecil.`,
      holdersMid: (v) => `${v} holder — masih kerumunan kecil.`,
      holdersMany: (v) => `${v} holder — basis holder luas.`,
      holdersUnknown: "Jumlah holder tidak ada.",
      devHigh: (v) => `Wallet developer masih memegang ${v}%.`,
      devMid: (v) => `Wallet developer memegang ${v}%.`,
      ageNew: (v) => `Pool teratas tertua berumur ${v} — baru lahir, tanpa rekam jejak.`,
      ageWeek: (v) => `Pool teratas tertua baru berumur ${v}.`,
      ageMonth: (v) => `Pool teratas tertua berumur ${v}.`,
      ageOld: (v) => `Pool sudah diperdagangkan ${v} — ada rekam jejak.`,
      ageUnknown: "Umur pool tidak diketahui.",
      gtLow: (v) => `GT Score CoinGecko rendah (${v}/100).`,
      gtMid: (v) => `GT Score CoinGecko sedang (${v}/100).`,
      gtOk: (v) => `GT Score CoinGecko solid (${v}/100).`,
      gtUnknown: "Belum ada GT Score CoinGecko.",
      verified: "Info token terverifikasi di GeckoTerminal/CoinGecko.",
      notVerified: "Info token belum terverifikasi — nama/logo bisa meniru proyek asli.",
      sellHeavy: (v) => `Tekanan jual berat: ${v} transaksi pool teratas 24j adalah jual.`,
      sellMore: (v) => `Jual mengalahkan beli (${v} transaksi 24j).`,
      flowBalanced: (v) => `Arus beli/jual seimbang (${v} jual dalam 24j).`,
      churnHigh: (v) => `Volume 24j adalah ${v}× likuiditas — berputar liar, mungkin wash trading.`,
      churnLow: () => "Hampir tidak ada perdagangan 24j dibanding likuiditas — mungkin ditinggalkan.",
      swingBig: (v) => `Harga berayun ${v} dalam 24j — volatilitas ekstrem.`,
      swingMid: (v) => `Harga bergerak ${v} dalam 24j — volatil.`,
    },
  },
};
const t = () => T[lang];

const fmtUsd = (v) => v === null || v === undefined ? "—" :
  v >= 1 ? "$" + v.toLocaleString("en-US", { maximumFractionDigits: v >= 1000 ? 0 : 2 }) :
  "$" + v.toPrecision(3);
const fmtNum = (v) => v === null || v === undefined ? "—" : Math.round(v).toLocaleString("en-US");
const fmtPct = (v, d = 1) => v === null || v === undefined ? "—" : v.toFixed(d) + "%";
const fmtAge = (days) => {
  if (days === null || days === undefined) return "—";
  if (days < 1) return Math.max(1, Math.round(days * 24)) + (lang === "id" ? " jam" : "h");
  if (days < 60) return Math.round(days) + (lang === "id" ? " hari" : " days");
  if (days < 730) return (days / 30.4).toFixed(1) + (lang === "id" ? " bulan" : " months");
  return (days / 365).toFixed(1) + (lang === "id" ? " tahun" : " years");
};
const short = (a) => a ? a.slice(0, 6) + "…" + a.slice(-4) : "";

function flagText(f) {
  const tpl = t().flags[f.key] || f.key;
  if (typeof tpl !== "function") return tpl;
  let v = f.detail;
  if (["liqTiny","liqLow","liqThin","liqOk","liqDeep"].includes(f.key)) v = fmtUsd(v);
  else if (f.key.startsWith("top10") || f.key.startsWith("dev")) v = v?.toFixed(1);
  else if (f.key.startsWith("holders")) v = fmtNum(v);
  else if (f.key.startsWith("age")) v = fmtAge(v);
  else if (f.key.startsWith("gt")) v = Math.round(v);
  else if (["sellHeavy","sellMore","flowBalanced"].includes(f.key)) v = fmtPct(v * 100, 0);
  else if (f.key === "churnHigh") v = v.toFixed(1);
  else if (f.key.startsWith("swing")) v = (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  return tpl(v);
}

async function fetchCheck(address) {
  if (serverMode) {
    const r = await fetch(`/api/check?address=${encodeURIComponent(address)}`);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || "upstream_error");
    return d;
  }
  const key = sessionStorage.getItem("cekdulu-cg-key");
  if (!key) throw new Error("need_key");
  const get = async (path, optional = false) => {
    const r = await fetch(CG + path, { headers: { "x-cg-pro-api-key": key } });
    if (!r.ok) { if (optional) return null; throw new Error(r.status === 404 ? "token_not_found" : "upstream_error"); }
    return r.json();
  };
  const [info, token, holders] = await Promise.all([
    get(`/onchain/networks/solana/tokens/${address}/info`),
    get(`/onchain/networks/solana/tokens/${address}?include=top_pools`),
    get(`/onchain/networks/solana/tokens/${address}/top_holders?holders=10`, true),
  ]);
  return { info, token, holders, checkedAt: new Date().toISOString() };
}

function unwrap(d) {
  return {
    info: d.info?.data?.attributes || {},
    token: d.token?.data?.attributes || {},
    pools: (d.token?.included || []).map((p) => ({
      ...p.attributes,
      dex: p.relationships?.dex?.data?.id || "—",
    })),
    holders: d.holders?.data?.attributes?.holders || [],
  };
}

async function runCheck(address, { push = true } = {}) {
  address = address.trim();
  const status = $("#status");
  if (!isSolanaAddress(address)) { status.textContent = t().invalid; return; }
  status.textContent = t().checking;
  try {
    const data = await fetchCheck(address);
    const raw = unwrap(data);
    const scored = scoreToken(raw);
    current = { address, raw, scored, checkedAt: data.checkedAt };
    render();
    status.textContent = "";
    if (push) history.replaceState(null, "", `?token=${address}`);
    saveRecent(address, raw.info.symbol || raw.token.symbol || short(address));
    $("#result").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    status.textContent =
      e.message === "token_not_found" ? t().notFound :
      e.message === "need_key" ? t().needKey : t().upstream;
    if (e.message === "need_key") $("#byok").hidden = false;
  }
}

function render() {
  if (!current) return;
  const { address, raw, scored } = current;
  const info = raw.info, token = raw.token, s = scored.stats;
  $("#result").hidden = false;
  $("#tImg").onerror = () => { $("#tImg").style.visibility = "hidden"; };
  $("#tImg").style.visibility = "visible";
  $("#tImg").src = info.image_url || token.image_url || "";
  $("#tName").textContent = info.name || token.name || "Unknown token";
  $("#tSymbol").textContent = info.symbol ? `(${info.symbol})` : "";
  $("#tAddr").textContent = address;
  $("#solscan").href = `https://solscan.io/token/${address}`;
  $("#scoreNum").textContent = scored.score;
  const color = scored.score >= 80 ? "var(--good)" : scored.score >= 60 ? "#a3e635" : scored.score >= 40 ? "var(--warn)" : "var(--bad)";
  $("#scoreNum").style.color = color;
  $("#scoreFill").style.width = scored.score + "%";
  $("#scoreFill").style.background = color;
  $("#grade").textContent = t().grades[scored.grade];
  $("#grade").style.color = color;
  $("#summary").textContent = t().summaries[scored.grade];
  $("#checkedAt").textContent = t().checkedAt(new Date(current.checkedAt).toLocaleString());

  $("#flags").innerHTML = scored.flags.map((f) => `
    <li class="${f.level}"><span class="icon">${f.level === "good" ? "✓" : f.level === "warn" ? "!" : "✕"}</span>
    <span>${flagText(f)}</span>${f.points ? `<span class="pts">−${f.points}</span>` : ""}</li>`).join("");

  const rows = [
    [t().stats.price, fmtUsd(s.priceUsd)],
    [t().stats.mcap, fmtUsd(s.marketCapUsd ?? s.fdvUsd)],
    [t().stats.liq, fmtUsd(s.liquidity)],
    [t().stats.vol, fmtUsd(s.volume24)],
    [t().stats.holders, fmtNum(s.holderCount)],
    [t().stats.gt, s.gtScore === null ? "—" : Math.round(s.gtScore) + " / 100"],
    [t().stats.age, fmtAge(s.poolAgeDays)],
    [t().stats.flow, `${fmtNum(s.buys24)} / ${fmtNum(s.sells24)}`],
  ];
  $("#stats").innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

  const dist = info.holders?.distribution_percentage || {};
  const parts = [dist.top_10, dist["11_20"], dist["21_40"], dist.rest].map((v) => Number.parseFloat(v) || 0);
  $("#concBar").innerHTML = parts.map((v) => `<div style="width:${v}%"></div>`).join("");
  $("#concLegend").innerHTML = parts.map((v, i) => `<span>${t().conc[i]}: <b>${v.toFixed(1)}%</b></span>`).join("");

  $("#poolsTable tbody").innerHTML = raw.pools.map((p) => `<tr>
    <td>${p.name || "—"}</td><td>${p.dex}</td>
    <td>${fmtUsd(Number.parseFloat(p.reserve_in_usd))}</td>
    <td>${fmtUsd(Number.parseFloat(p.volume_usd?.h24))}</td>
    <td>${fmtNum(p.transactions?.h24?.buys)} / ${fmtNum(p.transactions?.h24?.sells)}</td>
    <td>${p.pool_created_at ? new Date(p.pool_created_at).toLocaleDateString() : "—"}</td>
    <td>${fmtPct(Number.parseFloat(p.price_change_percentage?.h24))}</td></tr>`).join("")
    || `<tr><td colspan="7">—</td></tr>`;

  $("#holdersCard").hidden = !raw.holders.length;
  $("#holdersTable tbody").innerHTML = raw.holders.map((h) => `<tr>
    <td>${h.rank}</td>
    <td><a target="_blank" rel="noopener" href="https://solscan.io/account/${h.address}">${short(h.address)}</a>${h.label ? ` · ${h.label}` : ""}</td>
    <td>${fmtPct(Number.parseFloat(h.percentage), 2)}</td>
    <td>${fmtUsd(Number.parseFloat(h.value))}</td></tr>`).join("");

  renderSwap();
}

function renderSwap() {
  if (!current) return;
  const amt = Number($("#swapAmt").value) || 0;
  const reserves = current.raw.pools.map((p) => Number.parseFloat(p.reserve_in_usd)).filter(Number.isFinite);
  const deepest = reserves.length ? Math.max(...reserves) : null;
  const est = estimateImpact(amt, deepest);
  $("#swapOut").innerHTML = est
    ? t().swapOut(fmtUsd(amt), est.impactPct.toFixed(2), fmtUsd(est.receivedUsd))
    : t().swapNone;
}

function saveRecent(address, symbol) {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("cekdulu-recent") || "[]"); } catch {}
  list = [{ address, symbol }, ...list.filter((x) => x.address !== address)].slice(0, 6);
  localStorage.setItem("cekdulu-recent", JSON.stringify(list));
  renderRecent();
}
function renderRecent() {
  let list = [];
  try { list = JSON.parse(localStorage.getItem("cekdulu-recent") || "[]"); } catch {}
  const el = $("#recent");
  el.hidden = !list.length;
  el.innerHTML = list.length
    ? `<span>${t().recent}</span>` + list.map((x) =>
        `<button type="button" class="chip" data-addr="${x.address}">${x.symbol} · ${short(x.address)}</button>`).join("")
    : "";
  el.querySelectorAll("[data-addr]").forEach((b) => b.onclick = () => { $("#address").value = b.dataset.addr; runCheck(b.dataset.addr); });
}

async function loadTrending() {
  try {
    let data;
    if (serverMode) {
      const r = await fetch("/api/trending");
      if (!r.ok) return;
      data = await r.json();
    } else {
      const key = sessionStorage.getItem("cekdulu-cg-key");
      if (!key) return;
      const r = await fetch(`${CG}/onchain/networks/solana/trending_pools`, { headers: { "x-cg-pro-api-key": key } });
      if (!r.ok) return;
      data = await r.json();
    }
    const pools = (data.data || []).slice(0, 8);
    if (!pools.length) return;
    $("#trendingWrap").hidden = false;
    $("#trending").innerHTML = pools.map((p) => {
      const a = p.attributes || {};
      const base = (p.relationships?.base_token?.data?.id || "").replace(/^solana_/, "");
      return `<button type="button" class="trend" data-addr="${base}">
        <b>${a.name || "—"}</b>
        <span>${fmtUsd(Number.parseFloat(a.reserve_in_usd))} liq · ${fmtPct(Number.parseFloat(a.price_change_percentage?.h24))} 24h</span>
      </button>`;
    }).join("");
    $("#trending").querySelectorAll("[data-addr]").forEach((b) => b.onclick = () => { $("#address").value = b.dataset.addr; runCheck(b.dataset.addr); });
  } catch {}
}

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t()[el.dataset.i18n] || el.innerHTML; });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => { el.placeholder = t()[el.dataset.i18nPh] || el.placeholder; });
  $("#langToggle").textContent = lang === "en" ? "Bahasa Indonesia" : "English";
  renderRecent();
  if (current) render();
}

$("#langToggle").onclick = () => {
  lang = lang === "en" ? "id" : "en";
  localStorage.setItem("cekdulu-lang", lang);
  applyLang();
};
$("#checkForm").onsubmit = (e) => { e.preventDefault(); runCheck($("#address").value); };
document.querySelectorAll(".examples [data-addr]").forEach((b) =>
  b.onclick = () => { $("#address").value = b.dataset.addr; runCheck(b.dataset.addr); });
$("#byokForm").onsubmit = (e) => {
  e.preventDefault();
  const key = $("#byokKey").value.trim();
  if (!key) return;
  sessionStorage.setItem("cekdulu-cg-key", key);
  $("#byokKey").value = "";
  $("#byok").hidden = true;
  loadTrending();
  if ($("#address").value.trim()) runCheck($("#address").value);
};
$("#copyAddr").onclick = async () => { await navigator.clipboard.writeText(current.address); $("#status").textContent = t().copied; };
$("#shareBtn").onclick = async () => {
  await navigator.clipboard.writeText(`${location.origin}${location.pathname}?token=${current.address}`);
  $("#status").textContent = t().copied;
};
$("#swapAmt").oninput = () => { $("#swapRange").value = Math.min(10000, Number($("#swapAmt").value) || 0); renderSwap(); };
$("#swapRange").oninput = () => { $("#swapAmt").value = $("#swapRange").value; renderSwap(); };
$("#compareForm").onsubmit = async (e) => {
  e.preventDefault();
  const addr = $("#compareAddr").value.trim();
  if (!isSolanaAddress(addr) || !current) return;
  $("#compareOut").innerHTML = `<p class="muted">${t().checking}</p>`;
  try {
    const raw = unwrap(await fetchCheck(addr));
    const scored = scoreToken(raw);
    const mini = (name, symbol, sc) => `<div class="mini"><div class="muted">${name} ${symbol ? `(${symbol})` : ""}</div>
      <div class="n">${sc.score}</div><div>${t().grades[sc.grade]}</div>
      <div class="muted small">${t().stats.liq}: ${fmtUsd(sc.stats.liquidity)} · Top 10: ${fmtPct(sc.stats.top10)} · ${t().stats.holders}: ${fmtNum(sc.stats.holderCount)}</div></div>`;
    $("#compareOut").innerHTML =
      mini(current.raw.info.name || "Token A", current.raw.info.symbol, current.scored) +
      mini(raw.info.name || "Token B", raw.info.symbol, scored);
  } catch { $("#compareOut").innerHTML = `<p class="status">${t().upstream}</p>`; }
};

(async function init() {
  applyLang();
  try {
    const r = await fetch("/api/health");
    const d = await r.json();
    serverMode = Boolean(d.ok && d.keyConfigured);
  } catch { serverMode = false; }
  if (!serverMode && !sessionStorage.getItem("cekdulu-cg-key")) $("#byok").hidden = false;
  loadTrending();
  const token = new URLSearchParams(location.search).get("token");
  if (token) { $("#address").value = token; runCheck(token, { push: false }); }
})();
