/* VietBoard web: reads the VietBoard realm straight from a Gno.land RPC node.
   No backend, no keys. Override the node with ?rpc=https://… for local testing. */
"use strict";

const ADDR = "g1zuqwk6gf530ttgfkqc4f00p5ztn7nucene78dh";
const REALM = `gno.land/r/${ADDR}/vietboard`;
const CALLS = `gno.land/r/${ADDR}/vbcalls`;
const params = new URLSearchParams(location.search);
const RPC = params.get("rpc") || "https://rpc.onyx.testnets.gno.land:443";
const WEB = params.get("web") || "https://onyx.testnets.gno.land";
const CHAIN = params.get("chain") || "onyx-1";

const T = {
  en: {
    nav_glance: "Today", nav_calc: "Gold calculator", nav_boards: "All prices", nav_dev: "Developers", nav_calls: "Calls game ↗",
    hero_title: "Vietnam's everyday prices, on-chain.",
    hero_lede: "SJC gold, world gold, the dollar at three banks, petrol and savings rates: published to a Gno.land realm every few hours, with history, readable by anyone and by any other realm.",
    cta_realm: "Open the realm on gnoweb ↗", cta_repo: "Source code ↗",
    glance_title: "Today at a glance", chart_title: "Gold in Vietnam vs the world (₫ per lượng)",
    chart_note: "SJC history before the first on-chain day was back-filled from SJC's published daily prices. World gold is converted at the Vietcombank USD rate, before taxes and fees.",
    calc_title: "Gold calculator", calc_note: "1 lượng (tael) = 10 chỉ = 37.5 g. Uses the latest on-chain prices.",
    calc_amount: "Amount", calc_unit: "Unit", calc_product: "Product",
    boards_title: "All prices", dev_title: "Use the data",
    dev_lede: "VietBoard is an oracle-style realm. Other realms import it and call plain read functions. Values are fixed-point integers, so there are no float surprises.",
    dev_rpc: "Or read the whole board with one RPC query, no wallet or key needed:", dev_api: "Full API reference on gnoweb ↗",
    footer: "Built by VN Data Tools for the Gnome Tavern hackathon. Data comes from public sources (SJC, PNJ, Vietcombank, BIDV, Techcombank, Petrolimex, world spot) and may be delayed. Not financial advice.",
    updated: "Last on-chain update", block: "block", series: "series", points: "points",
    cat_gold: "Gold", cat_fx: "Exchange rates", cat_fuel: "Fuel", cat_rates: "Deposit rates",
    th_item: "Item", th_latest: "Latest", th_prev: "vs prev", th_7d: "7 days", th_30d: "30 days", th_trend: "Trend",
    premium: "SJC premium over world gold", premium_sub: "per lượng", cheapest_usd: "Cheapest USD to buy", best_dep: "Best 12-month deposit",
    chi_fuel: "1 chỉ of SJC gold buys", liters: "liters of RON 95-V",
    vs_prev: "vs prev", d7: "7d",
    c_cost: "You pay", c_back: "Shop buys it back for", c_loss: "Round-trip cost", c_usd: "In US dollars (VCB)", c_world: "Same gold at world price", c_prem: "Premium you pay",
    low: "Low", high: "High", avg: "Average", kept: "Points kept / total", open_gnoweb: "Open on gnoweb ↗",
    err: "Could not reach the Gno.land node. The data is still on-chain: open the realm on gnoweb.",
    sell: "sell", buy: "buy", world: "World gold in ₫",
  },
  vi: {
    nav_glance: "Hôm nay", nav_calc: "Tính giá vàng", nav_boards: "Bảng giá", nav_dev: "Lập trình viên", nav_calls: "Trò chơi dự đoán ↗",
    hero_title: "Giá cả hằng ngày ở Việt Nam, trên blockchain.",
    hero_lede: "Giá vàng SJC, vàng thế giới, tỷ giá USD ở ba ngân hàng, giá xăng và lãi suất tiết kiệm: được ghi lên một realm Gno.land vài giờ một lần, có lịch sử, ai cũng đọc được, realm nào cũng dùng được.",
    cta_realm: "Mở realm trên gnoweb ↗", cta_repo: "Mã nguồn ↗",
    glance_title: "Tóm tắt hôm nay", chart_title: "Vàng trong nước so với thế giới (₫/lượng)",
    chart_note: "Lịch sử SJC trước ngày đầu tiên lên chain được lấy từ bảng giá theo ngày do SJC công bố. Vàng thế giới quy đổi theo tỷ giá USD Vietcombank, chưa gồm thuế phí.",
    calc_title: "Tính giá vàng", calc_note: "1 lượng = 10 chỉ = 37,5 g. Dùng giá mới nhất trên chain.",
    calc_amount: "Số lượng", calc_unit: "Đơn vị", calc_product: "Loại vàng",
    boards_title: "Bảng giá", dev_title: "Dùng dữ liệu",
    dev_lede: "VietBoard là một realm kiểu oracle. Realm khác import và gọi các hàm đọc. Giá trị là số nguyên dấu phẩy cố định, không lo sai số.",
    dev_rpc: "Hoặc đọc cả bảng giá bằng một lệnh RPC, không cần ví hay khoá:", dev_api: "Tài liệu API đầy đủ trên gnoweb ↗",
    footer: "VN Data Tools làm cho hackathon Gnome Tavern. Dữ liệu từ nguồn công khai (SJC, PNJ, Vietcombank, BIDV, Techcombank, Petrolimex, giá thế giới) và có thể chậm. Không phải lời khuyên tài chính.",
    updated: "Cập nhật trên chain lần cuối", block: "khối", series: "chuỗi", points: "điểm",
    cat_gold: "Vàng", cat_fx: "Tỷ giá", cat_fuel: "Xăng dầu", cat_rates: "Lãi suất",
    th_item: "Mục", th_latest: "Mới nhất", th_prev: "so với trước", th_7d: "7 ngày", th_30d: "30 ngày", th_trend: "Xu hướng",
    premium: "SJC đắt hơn vàng thế giới", premium_sub: "mỗi lượng", cheapest_usd: "Mua USD rẻ nhất", best_dep: "Lãi 12 tháng cao nhất",
    chi_fuel: "1 chỉ vàng SJC mua được", liters: "lít xăng RON 95-V",
    vs_prev: "so với trước", d7: "7 ngày",
    c_cost: "Bạn trả", c_back: "Tiệm mua lại", c_loss: "Mất khi mua rồi bán", c_usd: "Quy ra USD (VCB)", c_world: "Cùng lượng vàng theo giá thế giới", c_prem: "Phần chênh bạn trả",
    low: "Thấp nhất", high: "Cao nhất", avg: "Trung bình", kept: "Điểm lưu / tổng", open_gnoweb: "Mở trên gnoweb ↗",
    err: "Không kết nối được node Gno.land. Dữ liệu vẫn nằm trên chain: mở realm trên gnoweb.",
    sell: "bán", buy: "mua", world: "Vàng thế giới quy ₫",
  },
};
let lang = localStorage.getItem("vb_lang") || ((navigator.language || "").startsWith("vi") ? "vi" : "en");
const t = (k) => (T[lang] && T[lang][k]) || T.en[k] || k;

// ------------------------------------------------------------------ RPC
const dec = new TextDecoder();
function b64(s) { return btoa(String.fromCharCode(...new TextEncoder().encode(s))); }
async function qeval(expr) {
  const body = { jsonrpc: "2.0", id: 1, method: "abci_query", params: { path: "vm/qeval", data: b64(`${REALM}.${expr}`) } };
  const r = await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  const resp = j.result && j.result.response;
  if (!resp || resp.ResponseBase.Error) throw new Error("query failed: " + expr);
  const raw = atob(resp.ResponseBase.Data);
  return dec.decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)));
}
function goString(out) {
  const m = out.match(/^\((".*")\s+string\)/s);
  if (!m) throw new Error("unexpected: " + out.slice(0, 80));
  return JSON.parse(m[1]);
}
function goInts(out) { return [...out.matchAll(/\((-?\d+) int(?:64)?\)/g)].map((m) => Number(m[1])); }

// ------------------------------------------------------------------ state
const S = { meta: {}, order: [], hist: {}, stats: null };

function parseMeta(txt) {
  for (const line of txt.split("\n")) {
    if (!line) continue;
    const [key, category, d, unit, label, labelVi, source] = line.split("|");
    S.meta[key] = { key, category, decimals: Number(d), unit, label, labelVi, source };
    S.order.push(key);
  }
}
function parseHist(txt) {
  return txt.split("\n").filter(Boolean).map((l) => { const [v, at] = l.split("@"); return { v: Number(v), at: Number(at) }; });
}
const last = (k) => { const h = S.hist[k]; return h && h.length ? h[h.length - 1] : null; };
const real = (k, v) => v / 10 ** S.meta[k].decimals;

// ------------------------------------------------------------------ format
const nf = (d) => new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
function fmt(k, v) { const d = S.meta[k].decimals; return nf(d).format(real(k, v)); }
function compact(x) {
  const a = Math.abs(x);
  if (a >= 1e9) return (x / 1e9).toFixed(1) + "B";
  if (a >= 1e6) return (x / 1e6).toFixed(1) + "M";
  if (a >= 1e4) return (x / 1e3).toFixed(1) + "K";
  return nf(0).format(x);
}
function pct(a, b) { return a ? ((b - a) / a) * 100 : 0; }
function chg(k, from) {
  const l = last(k);
  if (!from || !l) return `<span class="flat">—</span>`;
  if (S.meta[k].category === "rates") {
    const d = real(k, l.v - from.v);
    return `<span class="${d > 0 ? "up" : d < 0 ? "down" : "flat"}">${d > 0 ? "+" : ""}${d.toFixed(2)}pp</span>`;
  }
  const p = pct(from.v, l.v);
  const cls = p > 0.0049 ? "up" : p < -0.0049 ? "down" : "flat";
  return `<span class="${cls}">${p > 0 ? "▲ +" : p < 0 ? "▼ " : ""}${p.toFixed(2)}%</span>`;
}
function ago(k, secs) {
  const h = S.hist[k];
  if (!h || h.length < 2) return null;
  const target = h[h.length - 1].at - secs;
  for (let i = h.length - 2; i >= 0; i--) if (h[i].at <= target) return h[i];
  return null;
}
const prev = (k) => { const h = S.hist[k]; return h && h.length > 1 ? h[h.length - 2] : null; };
const when = (at) => new Date(at * 1000).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short" }) + " (ICT)";
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const label = (k) => esc(lang === "vi" ? S.meta[k].labelVi : S.meta[k].label);

// ------------------------------------------------------------------ charts
function spark(points, color) {
  if (!points || !points.length) return "";
  const w = 110, h = 28, p = 3;
  const vs = points.map((x) => x.v), lo = Math.min(...vs), hi = Math.max(...vs);
  const xy = points.map((x, i) => [p + (points.length > 1 ? ((w - 2 * p) * i) / (points.length - 1) : 0), hi > lo ? p + ((h - 2 * p) * (hi - x.v)) / (hi - lo) : h / 2]);
  const [lx, ly] = xy[xy.length - 1];
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><polyline fill="none" stroke="${color}" stroke-width="1.6" points="${xy.map((a) => a.join(",")).join(" ")}"/><circle cx="${lx}" cy="${ly}" r="2.3" fill="${color}"/></svg>`;
}

function lineChart(el, lines, opt = {}) {
  lines = lines.filter((l) => l.points && l.points.length);
  if (!lines.length) { el.innerHTML = ""; return; }
  const W = 1000, H = opt.h || 300, L = 70, R = 16, Tp = 14, B = 30;
  const all = lines.flatMap((l) => l.points);
  const t0 = Math.min(...all.map((p) => p.at)), t1 = Math.max(...all.map((p) => p.at));
  let lo = Math.min(...all.map((p) => p.y)), hi = Math.max(...all.map((p) => p.y));
  if (hi === lo) { lo -= 1; hi += 1; }
  const padv = (hi - lo) * 0.08; lo -= padv; hi += padv;
  const X = (at) => L + (t1 > t0 ? ((W - L - R) * (at - t0)) / (t1 - t0) : (W - L - R) / 2);
  const Y = (y) => Tp + ((H - Tp - B) * (hi - y)) / (hi - lo);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
  for (let i = 0; i <= 4; i++) {
    const y = Tp + ((H - Tp - B) * i) / 4, v = hi - ((hi - lo) * i) / 4;
    s += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" stroke="#eee8dc"/><text x="${L - 8}" y="${y + 4}" font-size="12" text-anchor="end" fill="#888">${opt.fmtY ? opt.fmtY(v) : compact(v)}</text>`;
  }
  const days = (t1 - t0) / 86400, ticks = 5;
  for (let i = 0; i <= ticks; i++) {
    const at = t0 + ((t1 - t0) * i) / ticks;
    const d = new Date(at * 1000).toLocaleDateString(lang === "vi" ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "short", ...(days < 3 ? { hour: "2-digit" } : {}) });
    s += `<text x="${X(at)}" y="${H - 8}" font-size="12" text-anchor="${i === 0 ? "start" : i === ticks ? "end" : "middle"}" fill="#888">${d}</text>`;
  }
  for (const l of lines) {
    const pts = l.points.map((p) => `${X(p.at).toFixed(1)},${Y(p.y).toFixed(1)}`).join(" ");
    if (l.points.length > 1) s += `<polyline fill="none" stroke="${l.color}" stroke-width="2.4" stroke-linejoin="round" points="${pts}"/>`;
    const lp = l.points[l.points.length - 1];
    s += `<circle cx="${X(lp.at)}" cy="${Y(lp.y)}" r="4" fill="${l.color}"/>`;
  }
  s += `<line id="hair" x1="0" x2="0" y1="${Tp}" y2="${H - B}" stroke="#bbb" stroke-dasharray="3 3" visibility="hidden"/></svg><div class="tip"></div>`;
  el.innerHTML = s;
  const svg = el.querySelector("svg"), tip = el.querySelector(".tip"), hair = el.querySelector("#hair");
  svg.addEventListener("mousemove", (e) => {
    const r = svg.getBoundingClientRect();
    const at = t0 + ((t1 - t0) * ((e.clientX - r.left) / r.width * W - L)) / (W - L - R);
    const rows = lines.map((l) => {
      let best = l.points[0];
      for (const p of l.points) if (Math.abs(p.at - at) < Math.abs(best.at - at)) best = p;
      return { l, p: best };
    });
    const p0 = rows[0].p;
    hair.setAttribute("x1", X(p0.at)); hair.setAttribute("x2", X(p0.at)); hair.setAttribute("visibility", "visible");
    tip.style.display = "block";
    tip.style.left = (X(p0.at) / W) * r.width + "px";
    tip.style.top = (Y(p0.y) / H) * r.height + "px";
    tip.innerHTML = `${new Date(p0.at * 1000).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short" })}<br>` +
      rows.map(({ l, p }) => `<span style="color:${l.color}">●</span> ${esc(l.name)}: ${opt.fmtV ? opt.fmtV(p.y) : nf(0).format(p.y)}`).join("<br>");
  });
  svg.addEventListener("mouseleave", () => { tip.style.display = "none"; hair.setAttribute("visibility", "hidden"); });
}

const COLORS = { gold: "#c8930a", fx: "#2364aa", fuel: "#d35400", rates: "#6c3483" };
const asY = (k) => (S.hist[k] || []).map((p) => ({ at: p.at, y: real(k, p.v) }));

// ------------------------------------------------------------------ render
function i18n() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.getElementById("lang").textContent = lang === "vi" ? "EN" : "VI";
}

function card(k, title, value, unit, sub, cls = "") {
  return `<div class="card ${cls}" data-key="${k || ""}"><div class="k">${title}</div><div class="v">${value} <span class="u">${unit}</span></div><div class="d">${sub}</div></div>`;
}

function renderCards() {
  const out = [];
  const std = (k) => {
    const l = last(k); if (!l) return;
    out.push(card(k, label(k), fmt(k, l.v), esc(S.meta[k].unit), `${chg(k, prev(k))} ${t("vs_prev")} · ${chg(k, ago(k, 7 * 86400))} ${t("d7")}`));
  };
  std("gold.sjc.bar.sell");
  std("gold.sjc.ring.sell");
  std("gold.world.usd");
  const sjc = last("gold.sjc.bar.sell"), w = last("gold.world.vnd");
  if (sjc && w) out.push(card("gold.world.vnd", t("premium"), "+" + pct(w.v, sjc.v).toFixed(2) + "%", "", `≈ ${compact(sjc.v - w.v)} ₫ ${t("premium_sub")}`, "insight"));
  const usd = ["fx.vcb.usd.sell", "fx.bidv.usd.sell", "fx.tcb.usd.sell"].filter((k) => last(k));
  if (usd.length) {
    const min = Math.min(...usd.map((k) => last(k).v));
    const win = usd.filter((k) => last(k).v === min).map((k) => S.meta[k].source).join(" = ");
    out.push(card(usd[0], t("cheapest_usd"), fmt(usd[0], min), "₫", esc(win) + " · " + usd.map((k) => `${esc(S.meta[k].source)} ${fmt(k, last(k).v)}`).join(" · "), "insight"));
  }
  std("fuel.ron95v");
  const dep = ["rates.vcb.vnd.12m", "rates.bidv.vnd.12m"].filter((k) => last(k));
  if (dep.length) {
    const max = Math.max(...dep.map((k) => last(k).v));
    const win = dep.filter((k) => last(k).v === max).map((k) => S.meta[k].source).join(" = ");
    out.push(card(dep[0], t("best_dep"), fmt(dep[0], max), "%/yr", esc(win), "insight"));
  }
  const ron = last("fuel.ron95v");
  if (sjc && ron) out.push(card("fuel.ron95v", t("chi_fuel"), nf(0).format(Math.floor(sjc.v / 10 / ron.v)), t("liters"), "", "insight"));
  document.getElementById("cards").innerHTML = out.join("");
}

function renderGoldChart() {
  const lines = [
    { name: "SJC " + t("sell"), color: "#c0392b", points: asY("gold.sjc.bar.sell") },
    { name: "SJC " + t("buy"), color: "#1f7a4d", points: asY("gold.sjc.bar.buy") },
    { name: t("world"), color: "#2364aa", points: asY("gold.world.vnd") },
  ];
  document.getElementById("goldLegend").innerHTML = lines.map((l) => `<span><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join("");
  lineChart(document.getElementById("goldChart"), lines, { fmtV: (v) => nf(0).format(v) + " ₫" });
}

let tab = "gold";
function renderBoard() {
  const cats = ["gold", "fx", "fuel", "rates"];
  document.getElementById("tabs").innerHTML = cats.map((c) => `<button class="${c === tab ? "on" : ""}" data-cat="${c}">${t("cat_" + c)}</button>`).join("");
  const rows = S.order.filter((k) => S.meta[k].category === tab && last(k)).map((k) => `<tr data-key="${k}">
    <td>${esc(S.meta[k].label)}<span class="vi">${esc(S.meta[k].labelVi)}</span></td>
    <td><b>${fmt(k, last(k).v)}</b> <span class="u">${esc(S.meta[k].unit)}</span></td>
    <td>${chg(k, prev(k))}</td><td>${chg(k, ago(k, 7 * 86400))}</td><td>${chg(k, ago(k, 30 * 86400))}</td>
    <td>${spark(S.hist[k], COLORS[tab])}</td></tr>`).join("");
  document.getElementById("board").innerHTML = `<table><thead><tr><th>${t("th_item")}</th><th>${t("th_latest")}</th><th>${t("th_prev")}</th><th>${t("th_7d")}</th><th>${t("th_30d")}</th><th>${t("th_trend")}</th></tr></thead><tbody>${rows}</tbody></table>`;
}

function openDetail(k) {
  if (!S.meta[k] || !last(k)) return;
  const m = S.meta[k], h = S.hist[k];
  const sib = k.endsWith(".sell") ? k.replace(/\.sell$/, ".buy") : k.endsWith(".buy") ? k.replace(/\.buy$/, ".sell") : null;
  const lines = [{ name: m.label, color: COLORS[m.category], points: asY(k) }];
  if (sib && S.hist[sib] && S.hist[sib].length > 1) lines.push({ name: S.meta[sib].label, color: "#888", points: asY(sib) });
  document.getElementById("dTitle").innerHTML = `${label(k)} · <a href="${WEB}/r/${ADDR}/vietboard:s/${k}" target="_blank" rel="noopener">${t("open_gnoweb")}</a>`;
  const el = document.getElementById("detail"); el.classList.remove("hidden");
  lineChart(document.getElementById("dChart"), lines, { h: 280, fmtV: (v) => nf(m.decimals).format(v) + " " + m.unit, fmtY: (v) => (m.decimals ? nf(m.decimals).format(v) : compact(v)) });
  const vs = h.map((p) => p.v);
  const box = (a, b) => `<div>${a}<b>${b}</b></div>`;
  document.getElementById("dStats").innerHTML =
    box(t("th_latest"), fmt(k, last(k).v)) + box(t("low"), fmt(k, Math.min(...vs))) + box(t("high"), fmt(k, Math.max(...vs))) +
    box(t("avg"), fmt(k, Math.round(vs.reduce((a, b) => a + b, 0) / vs.length))) + box(t("th_7d"), chg(k, ago(k, 7 * 86400))) +
    box(t("th_30d"), chg(k, ago(k, 30 * 86400))) + box(t("updated"), when(last(k).at)) + box(t("kept"), `${h.length}`);
  el.scrollIntoView({ behavior: "smooth", block: "start" });
}

const PRODUCTS = [
  ["sjcbar", "SJC bar 1L · Vàng miếng SJC", "gold.sjc.bar.sell", "gold.sjc.bar.buy"],
  ["sjcring", "SJC ring 99.99 · Nhẫn SJC", "gold.sjc.ring.sell", "gold.sjc.ring.buy"],
  ["pnjring", "PNJ ring 999.9 · Nhẫn trơn PNJ", "gold.pnj.ring.sell", "gold.pnj.ring.buy"],
];
function renderCalc() {
  const sel = document.getElementById("cProduct");
  if (!sel.options.length) sel.innerHTML = PRODUCTS.filter((p) => last(p[2])).map((p) => `<option value="${p[0]}">${p[1]}</option>`).join("");
  const amt = Math.max(0, Number(document.getElementById("cAmount").value) || 0);
  const unit = document.getElementById("cUnit").value;
  const luong = unit === "luong" ? amt : unit === "chi" ? amt / 10 : amt / 37.5;
  const p = PRODUCTS.find((x) => x[0] === sel.value) || PRODUCTS[0];
  const s = last(p[2]), b = last(p[3]), w = last("gold.world.vnd"), usd = last("fx.vcb.usd.sell");
  if (!s) return;
  const cost = s.v * luong, back = b ? b.v * luong : 0, world = w ? w.v * luong : 0;
  const box = (k, v, sub = "") => `<div class="box"><span>${k}</span><b>${v}</b><span>${sub}</span></div>`;
  let h = box(t("c_cost"), nf(0).format(Math.round(cost)) + " ₫");
  if (b) h += box(t("c_back"), nf(0).format(Math.round(back)) + " ₫") + box(t("c_loss"), nf(0).format(Math.round(cost - back)) + " ₫", pct(cost, back).toFixed(2) + "%");
  if (usd) h += box(t("c_usd"), "$" + nf(0).format(Math.round(cost / real("fx.vcb.usd.sell", usd.v))));
  if (w) h += box(t("c_world"), nf(0).format(Math.round(world)) + " ₫") + box(t("c_prem"), nf(0).format(Math.round(cost - world)) + " ₫", "+" + pct(world, cost).toFixed(2) + "%");
  document.getElementById("cOut").innerHTML = h;
}

function renderStatic() {
  document.getElementById("realmLink").href = `${WEB}/r/${ADDR}/vietboard`;
  document.getElementById("apiLink").href = `${WEB}/r/${ADDR}/vietboard:api`;
  document.getElementById("callsLink").href = `${WEB}/r/${ADDR}/vbcalls`;
  document.getElementById("netLabel").textContent = `Gno.land testnet · ${CHAIN}`;
  document.getElementById("codeRealm").textContent =
`import vb "${REALM}"

// latest SJC bar sell price, VND per lượng, plus the unix time it was observed
price, at, ok := vb.Latest("gold.sjc.bar.sell")

// SJC premium over world gold, in basis points (1843 = 18.43%)
bps, ok := vb.PremiumBps()`;
  document.getElementById("codeCurl").textContent =
`gnokey query vm/qeval -remote ${RPC} \\
  -data '${REALM}.Snapshot()'
# gold.sjc.bar.sell=134900000@1796188800
# fx.vcb.usd.sell=2637000@1796229300   (2 decimals: 26,370.00 ₫)
# ...`;
}

function renderAll() {
  i18n(); renderStatic();
  if (!S.stats) return;
  const [n, pts, at, height] = S.stats;
  document.getElementById("lastUpdate").innerHTML = `${t("updated")}: <b>${when(at)}</b> · ${t("block")} ${nf(0).format(height)} · ${n} ${t("series")} · ${nf(0).format(pts)} ${t("points")}`;
  renderCards(); renderGoldChart(); renderBoard(); renderCalc();
}

async function load() {
  renderAll();
  try {
    const [meta, stats] = await Promise.all([qeval("Meta()"), qeval("Stats()")]);
    parseMeta(goString(meta));
    S.stats = goInts(stats);
    const keys = [...S.order];
    for (let i = 0; i < keys.length; i += 8) {
      await Promise.all(keys.slice(i, i + 8).map(async (k) => { S.hist[k] = parseHist(goString(await qeval(`HistoryText("${k}", 0)`))); }));
    }
    document.getElementById("netDot").className = "dot ok";
    renderAll();
  } catch (e) {
    console.error(e);
    document.getElementById("netDot").className = "dot bad";
    document.getElementById("lastUpdate").innerHTML = `<div class="err">${t("err")}</div>`;
  }
}

document.addEventListener("click", (e) => {
  const tb = e.target.closest("[data-cat]"); if (tb) { tab = tb.dataset.cat; renderBoard(); return; }
  const k = e.target.closest("[data-key]"); if (k && k.dataset.key && !e.target.closest("a")) openDetail(k.dataset.key);
});
document.getElementById("dClose").onclick = () => document.getElementById("detail").classList.add("hidden");
document.getElementById("lang").onclick = () => { lang = lang === "vi" ? "en" : "vi"; localStorage.setItem("vb_lang", lang); renderAll(); };
["cAmount", "cUnit", "cProduct"].forEach((id) => document.getElementById(id).addEventListener("input", renderCalc));
load();
