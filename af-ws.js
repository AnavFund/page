"use strict";
/* ---------- ANAV Equity Fund: clean, app-style layer loaded after every other script ----------
   Overrides the shell, the chart and the investor's main screens. All fund logic stays in the shared files. */

const MARK = (s = 30, inv = false) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="16" fill="${inv ? "#fff" : "#1d1c1a"}"/><path d="M10 22.5 16 9.5l6 13M12.4 17.6h7.2" fill="none" stroke="${inv ? "#1d1c1a" : "#fff"}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const WORD = (inv) => `<span class="wm${inv ? " inv" : ""}">${MARK(28, inv)}<b>ANAV</b><i>Equity Fund</i></span>`;

/* ---------- ranges ---------- */
const WSR = [["1W", 7], ["1M", 30], ["3M", 91], ["6M", 182], ["YTD", "ytd"], ["1Y", 365], ["All", null]];
function cutTo(pts, k) {
  const r = (WSR.find((x) => x[0] === k) || WSR[WSR.length - 1])[1];
  if (r === null || pts.length < 3) return pts;
  const last = new Date(pts[pts.length - 1].d + "T12:00:00");
  const c = r === "ytd" ? last.getFullYear() + "-01-01" : new Date(last - r * 864e5).toISOString().slice(0, 10);
  const before = [...pts].reverse().find((p) => p.d < c), cut = pts.filter((p) => p.d >= c);
  const out = before ? [{ d: c, v: before.v }, ...cut.filter((p) => p.d !== c)] : cut;
  return out.length >= 2 ? out : pts.slice(-2);
}
const pills = (act, curK) => `<div class="rpills" role="tablist">${WSR.map(([k]) => `<button role="tab" aria-selected="${curK === k}" class="${curK === k ? "on" : ""}" data-a="${act}" data-k="${k}">${k === "All" ? "All" : k}</button>`).join("")}</div>`;

/* ---------- chart: no grid, one line, soft fill, dotted start line ---------- */
function lineChart(pts, fmt, emptyMsg, cmp) {
  if (pts.length < 2) return `<div class="ws-empty-chart"><svg viewBox="0 0 800 220" preserveAspectRatio="none" aria-hidden="true"><path d="M0 170 C120 165 200 150 300 140 S470 120 560 95 S720 70 800 60" fill="none" stroke="var(--line-2)" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round"/></svg><p>${esc(emptyMsg)}</p></div>`;
  const W = 800, H = 240, L = 4, R = 4, T = 18, B = 26, id = "c" + ++chId;
  const allv = pts.map((p) => p.v).concat(cmp ? cmp.map((p) => p.v) : []);
  let lo = Math.min(...allv), hi = Math.max(...allv);
  if (hi === lo) { hi += Math.abs(hi) * 0.01 || 1; lo -= Math.abs(lo) * 0.01 || 1; }
  const pad = (hi - lo) * 0.14; lo -= pad; hi += pad;
  const x = (i) => L + (i * (W - L - R)) / (pts.length - 1), y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const path = pts.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ");
  const last = pts.length - 1, up = pts[last].v >= pts[0].v, col = up ? "var(--up)" : "var(--down)";
  CH[id] = { pts, fmt, L, R, W, H, x, y };
  return `<div class="chart ws" data-chart="${id}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Line chart from ${esc(day(pts[0].d))} to ${esc(day(pts[last].d))}, ${esc(fmt(pts[0].v))} to ${esc(fmt(pts[last].v))}">
    <defs><linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".16"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <line x1="${L}" x2="${W - R}" y1="${y(pts[0].v)}" y2="${y(pts[0].v)}" stroke="var(--faint)" stroke-width="1.4" stroke-dasharray="1.5 5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    <path d="${path} L${x(last)} ${H - B} L${x(0)} ${H - B} Z" fill="url(#${id}g)"/>
    ${cmp ? `<path d="${cmp.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.v).toFixed(1)).join(" ")}" fill="none" stroke="var(--faint)" stroke-width="1.6" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>` : ""}
    <path d="${path}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
    <line class="hl" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden"/><circle class="hd" r="5" fill="${col}" stroke="#fff" stroke-width="2" visibility="hidden"/>
  </svg><div class="tip"></div><div class="axis"><span>${esc(day(pts[0].d))}</span><span>${esc(day(pts[last].d))}</span></div></div>`;
}

/* ---------- shell ---------- */
const MOBILE_TABS = [["portal", "Home", "home"], ["portal-performance", "Performance", "chart"], ["portal-move", "Invest", "swap"], ["portal-transactions", "Activity", "list"], ["portal-account", "Account", "user"]];
const TAB_OF = { portal: "portal", "portal-holdings": "portal-performance", "portal-performance": "portal-performance", "portal-fund": "portal-performance", "portal-move": "portal-move", "portal-invest": "portal-move", "portal-redeem": "portal-move", "portal-recurring": "portal-move", "portal-goals": "portal-move", "portal-transactions": "portal-transactions", "portal-confirmation": "portal-transactions" };
function appShell(o) {
  const inv = o.label !== "Manager console", back = o.back || BACK[o.slug];
  const flat = o.nav.flatMap((g) => g.items);
  const tab = TAB_OF[o.slug] || (o.slug.startsWith("portal") || o.slug === "apply" ? "portal-account" : "");
  const tabs = inv && isInv();
  const menuItems = (tabs ? MOBILE_TABS.map(([k, t]) => [k, t]) : []).concat([[ "home", "Fund website" ]]);
  const mmenu = `<details class="mmenu"><summary aria-label="Menu"><span></span><span></span><span></span></summary><div class="mmenu-p">${menuItems.map(([k, t]) => `<a href="#${k}" class="${tab === k ? "on" : ""}">${t}</a>`).join("")}${o.switchTo ? `<a href="#${o.switchTo[0]}">${o.switchTo[1]}</a>` : ""}<button data-a="signout">Log out</button></div></details>`;
  const toplinks = tabs ? `<nav class="tlinks" aria-label="Account">${MOBILE_TABS.map(([k, t]) => `<a href="#${k}" class="${tab === k ? "on" : ""}">${t}</a>`).join("")}</nav>` : `<nav class="tlinks"><span class="ctag">${inv ? "Your account" : "Manager console"}</span></nav>`;
  const chips = !tabs ? `<nav class="mchips" aria-label="${o.label}">${flat.map(([k, t, , badge]) => `<a href="#${k}" class="${k === o.slug ? "on" : ""}">${t}${badge ? ` <em>${badge}</em>` : ""}</a>`).join("")}</nav>` : "";
  const initials = (S.profile?.full_name || S.session.user.email).split(/[\s@]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return `<div class="app ${inv ? "is-inv" : "is-con"}">
  <header class="sh"><div class="shw"><a class="shlogo" href="#${inv ? "portal" : "console"}" aria-label="Home">${WORD()}</a>${toplinks}
    <div class="shr">${o.switchTo ? `<a class="tl2" href="#${o.switchTo[0]}">${o.switchTo[1]}</a>` : ""}<a class="tl2 hide-m" href="#home">Fund website</a><a class="av" href="#${inv ? "portal-account" : "console-settings"}" title="${esc(S.session.user.email)}" aria-label="Account">${esc(initials)}</a><button class="tl2 hide-m" data-a="signout">Log out</button>${mmenu}</div></div></header>
  ${chips ? `<div class="chipbar"><div class="shw">${chips}</div></div>` : ""}
  <div class="amain"><header class="ahead"><div>${back ? `<a class="backlink" href="#${back[0]}">${I.back}${back[1]}</a>` : ""}<h1>${o.title}</h1>${o.sub ? `<p>${o.sub}</p>` : ""}</div>${o.actions ? `<div class="bar">${o.actions}</div>` : ""}</header>
    <div class="stack">${o.body}</div></div></div>`;
}
const BACK = { "portal-invest": ["portal-move", "Invest"], "portal-redeem": ["portal-move", "Invest"], "portal-recurring": ["portal-move", "Invest"], "portal-goals": ["portal-move", "Invest"], "portal-fund": ["portal-performance", "Performance"], "portal-holdings": ["portal-performance", "Performance"], "portal-confirmation": ["portal-transactions", "Activity"] };
["portal-documents", "portal-tax", "portal-notifications", "portal-messages", "portal-profile", "portal-security", "portal-help"].forEach((k) => (BACK[k] = ["portal-account", "Account"]));
function portalPage(slug, title, body, o = {}) {
  page(slug, typeof title === "function" ? "My account" : title, "portal", () => {
    if (!S.session) return authShell(authForm());
    if (!isInv() && !o.all) return appShell({ slug, label: "Investor account", title: "Almost there", nav: portalNav(), body: `<div class="card"><h3>This fund is invitation only</h3><p class="mut" style="margin:6px 0 18px">Your login works, but ${esc(S.session.user.email)} has not been invited to ${esc(S.settings.name)}. Invitations are sent by the manager by email. If you were expecting one, message the manager.</p><div class="bar"><a class="btn pri" href="#portal-messages">Message the manager</a></div></div>` });
    return appShell({ slug, label: "Investor account", title: typeof title === "function" ? title() : o.h || title, sub: o.sub ? o.sub() : "", nav: portalNav(), actions: o.actions ? o.actions() : "", switchTo: isMgr() ? ["console", "Manager console"] : null, body: body(), back: BACK[slug], hideHead: o.hideHead });
  });
}
function portalNav() {
  const unread = S.msgs.filter((m) => m.from_manager && !m.read_at).length, pend = S.orders.filter((o) => o.status === "pending").length, un = unseen();
  if (!isInv()) return [{ h: "Account", items: [["portal-messages", "Messages", "chat", unread], ["portal-profile", "Profile", "user"], ["portal-security", "Security", "lock"], ["portal-help", "Help", "help"]] }];
  return [
    { h: "", items: [["portal", "Home", "home"], ["portal-performance", "Performance", "chart"], ["portal-move", "Invest", "swap"], ["portal-transactions", "Activity", "list", pend]] },
    { h: "More", items: [["portal-fund", "About the fund", "bank"], ["portal-goals", "Goals", "target"], ["portal-documents", "Documents", "file"], ["portal-notifications", "Notifications", "bell", un], ["portal-messages", "Messages", "chat", unread], ["portal-account", "Account", "user"]] },
  ];
}

/* ---------- sign in ---------- */
function authShell(inner, back = true) {
  return `<div class="wsauth"><header><a href="#home" aria-label="ANAV Equity Fund home">${WORD()}</a>${back ? `<a class="tl" href="#home">Back to site</a>` : ""}</header>
  <main><div class="authx-box">${inner}</div></main>
  <footer class="wsauth-f"><span>ANAV Equity Fund is a high-risk private fund for eligible investors. You can lose some or all of what you invest.</span><span><a href="#terms">Terms</a><a href="#privacy">Privacy</a><a href="#contact">Contact</a></span></footer></div>`;
}

/* ---------- investor screens ---------- */
const badge = (t) => { const s = String(t || "?").replace(/\..*$/, "").slice(0, 4); let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return `<span class="tb" style="--h:${h}">${esc(s.slice(0, s.length > 3 ? 4 : 3))}</span>`; };
const chgLine = (v, p, label) => `<div class="chg ${sign(v)}">${N(v) >= 0 ? "▲" : "▼"} ${money(Math.abs(N(v)))}${p === null || p === undefined ? "" : ` (${(Math.abs(p) * 100).toFixed(2)}%)`} <span>${label}</span></div>`;
const rangeLabel = (k) => ({ "1W": "past week", "1M": "past month", "3M": "past 3 months", "6M": "past 6 months", YTD: "year to date", "1Y": "past year", All: "all time" }[k]);

portalPage("portal", hello, () => {
  const m = myStats(), k = S.prange && WSR.some((x) => x[0] === S.prange) ? S.prange : "All", pts = cutTo(myValueSeries(), k);
  let gain = null, gp = null;
  if (pts.length >= 2) { const s0 = pts[0], flows = S.ledger.filter((r) => r.at.slice(0, 10) > s0.d).reduce((a, r) => a + N(r.amount), 0); gain = pts[pts.length - 1].v - s0.v - flows; const base = s0.v + Math.max(0, flows); gp = base > 0 ? gain / base : null; }
  const h = [...S.fundHoldings].sort((a, b) => N(b.qty) * N(b.last_price) - N(a.qty) * N(a.last_price)), aum = N(S.snap?.aum), share = N(S.snap?.units) > 0 ? m.units / N(S.snap.units) : 0;
  const pend = S.orders.filter((o) => o.status === "pending"), f = feed().slice(0, 5), b = bookStats(S.ledger), g = prefs().goal, plan = S.plan, F = { weekly: "every week", biweekly: "every two weeks", monthly: "every month" };
  const main = `<section class="bal">
    <div class="bal-top"><div><div class="k">Total value</div><div class="big num">${money(m.value)}</div>
      ${gain === null ? `<div class="chg mut">Your chart starts with your first deposit</div>` : chgLine(gain, gp, rangeLabel(k))}</div>
      <div class="bal-btns">${m.units > 0 || S.orders.some((o) => o.kind === "subscribe" && o.status === "pending") ? "" : `<a class="btn pri" href="#portal-invest">Buy your unit</a>`}<a class="btn" href="#portal-redeem">Withdraw</a></div></div>
    ${lineChart(pts, (v) => money(v), m.units > 0 ? "Your chart fills in as the fund records daily values." : "Make your first investment to start your chart.")}
    ${pills("prange", k)}
  </section>
  <section class="card list">
    <div class="lh"><h3>Your investment</h3><a class="tl" href="#portal-performance">Performance</a></div>
    <a class="row" href="#portal-fund">${MARK(40)}<div class="rm"><b>${esc(S.settings.name)}</b><small>${num(m.units, 4)} units at ${money(liveNav(), 4)}</small></div><div class="rv"><b class="num">${money(m.value)}</b><small class="${sign(m.value - b.book)}">${b.book > 0 ? signed(m.value - b.book) + " (" + pct((m.value - b.book) / b.book) + ")" : "–"}</small></div></a>
  </section>`;
  const side = `${pend.length ? `<a class="card banner" href="#portal-transactions"><span class="dot"></span><div><b>${pend.length} request${pend.length > 1 ? "s" : ""} in progress</b><small>${pend.map((o) => o.kind === "subscribe" ? "Deposit of " + money(o.amount) : "Withdrawal").join(", ")}</small></div>${I.back}</a>` : ""}
  <section class="card list"><div class="lh"><h3>Requests</h3></div>
    <a class="row" href="#portal-invest"><span class="ib">${I.plus}</span><div class="rm"><b>Buy your unit</b><small>1 unit for ${money(baseAmt(), 0)}, approved by the manager</small></div>${I.back}</a>
    <a class="row" href="#portal-redeem"><span class="ib">${I.minus}</span><div class="rm"><b>Withdraw</b><small>${m.units > 0 ? money(m.value) + " available" : "Nothing to withdraw yet"}</small></div>${I.back}</a></section>
  <section class="card"><div class="lh0"><h3>Your goal</h3><a class="tl" href="#portal-goals">${g ? "Edit" : "Set one"}</a></div>${g && N(g.target) > 0 ? `<p class="mut" style="margin:6px 0 10px">${esc(g.name || "My goal")}: ${money(g.target, 0)}${g.date ? " by " + day(g.date) : ""}</p><div class="meter"><i style="width:${Math.min(100, (m.value / N(g.target)) * 100).toFixed(1)}%"></i></div><p class="hint">${Math.min(100, (m.value / N(g.target)) * 100).toFixed(0)}% of the way there</p>` : `<p class="mut" style="margin-top:6px">Pick a target and see how you are tracking.</p>`}</section>
  <section class="card list"><div class="lh"><h3>Recent activity</h3><a class="tl" href="#portal-transactions">See all</a></div>
    ${f.length ? f.map((x) => `<a class="row" href="#${x.href}"><div class="rm"><b>${esc(x.t)}</b><small>${day(x.at)}${x.d ? " · " + esc(x.d) : ""}</small></div></a>`).join("") : `<div class="empty">Nothing yet.</div>`}</section>`;
  return `<div class="hgrid"><div class="hmain">${main}</div><aside class="hside">${side}</aside></div>`;
}, { sub: () => "" });
ACT.prange = (b) => { S.prange = b.dataset.k; render(); };

portalPage("portal-holdings", "Holdings", () => {
  const m = myStats(), aum = N(S.snap?.aum), h = [...S.fundHoldings].sort((a, b) => N(b.qty) * N(b.last_price) - N(a.qty) * N(a.last_price)), share = N(S.snap?.units) > 0 ? m.units / N(S.snap.units) : 0, cashW = N(S.snap?.cash_weight);
  const sect = sectorRows().filter((s) => s.label !== "Cash"), view = S.hview || "holdings";
  const bar = sect.length ? `<div class="stackbar">${sect.map((s, i) => `<i style="width:${(s.w * 100).toFixed(2)}%;background:${PAL2[i % PAL2.length]}" title="${esc(s.label)} ${(s.w * 100).toFixed(1)}%"></i>`).join("")}${cashW > 0 ? `<i style="width:${(cashW * 100).toFixed(2)}%;background:var(--line-2)" title="Cash"></i>` : ""}</div><ul class="legend">${sect.map((s, i) => `<li><i style="background:${PAL2[i % PAL2.length]}"></i>${esc(s.label)} <b>${(s.w * 100).toFixed(1)}%</b></li>`).join("")}${cashW > 0 ? `<li><i style="background:var(--line-2)"></i>Cash <b>${(cashW * 100).toFixed(1)}%</b></li>` : ""}</ul>` : "";
  return `<section class="card"><div class="k mut">Your share of the fund</div><div class="big2 num">${money(m.value)}</div><p class="mut" style="margin-top:-4px">You own ${share > 0 ? (share * 100).toFixed(2) + "%" : "0%"} of every position below.</p>${bar ? `<div style="margin-top:18px">${bar}</div>` : ""}</section>
  <div class="bar">${seg("hview", view, [["holdings", "Holdings"], ["sectors", "Sectors"]])}</div>
  <section class="card list">${view === "sectors" ? (sect.length ? sect.map((s, i) => `<div class="row"><span class="tb" style="--h:${(i * 57) % 360}">${esc(s.label.slice(0, 2))}</span><div class="rm"><b>${esc(s.label)}</b><small>${(s.w * 100).toFixed(2)}% of the fund</small></div><div class="rv"><b class="num">${money(s.w * m.value)}</b></div></div>`).join("") : `<div class="empty">No holdings yet.</div>`)
    : h.length ? h.map((x) => { const mv = N(x.qty) * N(x.last_price), d = x.prev_close ? N(x.last_price) / N(x.prev_close) - 1 : null; return `<div class="row">${badge(x.ticker)}<div class="rm"><b>${esc(x.ticker)}</b><small>${esc(x.name || "")}${x.currency && x.currency !== cur() ? " · " + esc(x.currency) : ""}</small></div><div class="rv"><b class="num">${money(mv * share)}</b><small><span class="mut">${aum > 0 ? (mv / aum * 100).toFixed(1) + "%" : ""}</span>${d === null ? "" : ` <span class="${sign(d)}">${pct(d)}</span>`}</small></div></div>`; }).join("") + (cashW > 0 ? `<div class="row"><span class="ib">${I.cash}</span><div class="rm"><b>Cash</b><small>Held by the fund</small></div><div class="rv"><b class="num">${money(cashW * aum * share)}</b><small class="mut">${(cashW * 100).toFixed(1)}%</small></div></div>` : "") : `<div class="empty">The fund has not bought anything yet.</div>`}</section>
  <div class="bar"><a class="btn" href="#portal-performance">${I.chart} Performance</a><a class="btn" href="#portal-fund">${I.bank} About the fund</a></div>`;
}, { sub: () => "" });
const PAL2 = ["#1d1c1a", "#3f6f5a", "#8fb39c", "#d9b44a", "#b5654a", "#6d7fa6", "#c9c3b8", "#4e4a44", "#a7c4d6"];

portalPage("portal-move", "Invest and withdraw", () => {
  const m = myStats(), p = S.plan, F = { weekly: "every week", biweekly: "every two weeks", monthly: "every month" };
  const r = (href, icon, t, s) => `<a class="row" href="#${href}"><span class="ib">${I[icon]}</span><div class="rm"><b>${t}</b><small>${s}</small></div>${I.back}</a>`;
  return `<section class="card list">${r("portal-invest", "plus", "Buy your unit", "1 unit for " + money(baseAmt(), 0) + ", approved by the manager")}${r("portal-redeem", "minus", "Withdraw", m.units > 0 ? "Up to " + money(m.value) + " available" : "Nothing to withdraw yet")}${r("portal-goals", "target", "Goal", prefs().goal ? esc(prefs().goal.name || "My goal") + ", " + money(prefs().goal.target, 0) : "Set a target and track it")}</section>
  ${pendingList()}
  <p class="hint">Every investment and withdrawal is reviewed and approved by the manager. Units are issued at the price on the day your investment is approved and your money has arrived.</p>`;
}, { sub: () => "" });

portalPage("portal-account", "Account", () => {
  const r = (href, icon, t, s, b) => `<a class="row" href="#${href}"><span class="ib">${I[icon]}</span><div class="rm"><b>${t}</b><small>${s}</small></div>${b ? `<em class="cnt">${b}</em>` : ""}${I.back}</a>`;
  const unread = S.msgs.filter((m) => m.from_manager && !m.read_at).length;
  return `<section class="card prof"><span class="av lg">${esc((S.profile?.full_name || S.session.user.email).split(/[\s@]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join(""))}</span><div><b>${esc(S.profile?.full_name || "Your account")}</b><small>${esc(S.session.user.email)}</small></div></section>
  <section class="card list">${r("portal-documents", "file", "Statements and documents", "Monthly statements, confirmations, fund documents")}${r("portal-tax", "receipt", "Tax centre", "Gains, distributions and slips by year")}${r("portal-messages", "chat", "Messages", "Talk to the manager", unread)}${r("portal-notifications", "bell", "Notifications", "Everything that happened on your account", unseen())}</section>
  <section class="card list">${r("portal-profile", "user", "Profile", "Name, phone, trusted contact")}${r("portal-security", "lock", "Security", "Password and sign-in activity")}${r("portal-help", "help", "Help", "Answers and guides")}${r("portal-fund", "bank", "About the fund", "Facts, fees, notices")}</section>
  <button class="btn block ghost" data-a="signout">Log out</button>`;
}, { all: true, sub: () => "" });

portalPage("portal-transactions", "Activity", () => {
  const f = S.txFilter || "all";
  const items = [];
  S.orders.forEach((o) => {
    const ln = S.ledger.find((r) => r.order_id === o.id), when = o.status === "pending" ? o.created_at : o.processed_at || o.created_at;
    if (f !== "all" && ((f === "subscription") !== (o.kind === "subscribe"))) return;
    const amt = o.status === "processed" ? N(o.filled_amount) : o.kind === "subscribe" ? N(o.amount) : o.redeem_all ? null : N(o.units) * liveNav();
    items.push({ at: when, o, ln, amt });
  });
  S.ledger.filter((r) => !r.order_id && (f === "all" || r.kind === f)).forEach((r) => items.push({ at: r.at, ln: r, amt: Math.abs(N(r.amount)) }));
  items.sort((a, b) => (a.at < b.at ? 1 : -1));
  const groups = {}; items.forEach((x) => { const k = (x.at || "").slice(0, 7); (groups[k] = groups[k] || []).push(x); });
  const ST = { pending: ["wait", "In progress"], processed: ["", ""], declined: ["bad", "Declined"], cancelled: ["mut", "Cancelled"] };
  const row = (x) => { const sub = x.o ? x.o.kind === "subscribe" : x.ln.kind === "subscription", st = x.o ? ST[x.o.status] : ["", ""];
    return `<${x.ln ? `button type="button" data-a="confirmation" data-id="${x.ln.id}"` : "div"} class="row">${`<span class="ib ${sub ? "in" : "out"}">${sub ? I.plus : I.minus}</span>`}<div class="rm"><b>${sub ? "Deposit" : "Withdrawal"}</b><small>${day(x.at)}${x.o ? " · " + esc(x.o.reference) : ""}${st[1] ? ` · <span class="${st[0]}">${st[1]}</span>` : ""}</small></div><div class="rv"><b class="num ${x.o && x.o.status !== "processed" ? "mut" : sub ? "" : ""}">${x.amt === null ? "All units" : (sub ? "+" : "−") + money(x.amt)}</b>${x.ln ? `<small class="mut">${num(Math.abs(N(x.ln.units)), 2)} units<span class="hm"> @ ${money(x.ln.nav, 4)}</span></small>` : ""}</div></${x.ln ? "button" : "div"}>`; };
  return `${pendingList()}<div class="bar">${seg("txfilter", f, [["all", "All"], ["subscription", "Deposits"], ["redemption", "Withdrawals"]])}<button class="btn sm sp" data-a="txcsv">${I.down} Export</button></div>
  ${items.length ? Object.keys(groups).map((k) => `<section class="card list"><div class="lh"><h3>${new Date(k + "-15T12:00:00").toLocaleDateString("en-CA", { month: "long", year: "numeric" })}</h3></div>${groups[k].map(row).join("")}</section>`).join("") : `<section class="card"><div class="empty">No activity yet. Your first deposit will show up here.</div></section>`}`;
}, { sub: () => "" });

/* ---------- public home ---------- */
page("home", "Home", "home", () => {
  const st = S.settings, si = sinceInception(), g = growthSeries(), last = S.nav[S.nav.length - 1], k = S.range && RANGES.some((x) => x[0] === S.range) ? S.range : "All";
  const top = (S.snap?.top || []).slice(0, 5);
  return `<section class="wshero"><div class="wrap">
    <div class="wshero-t"><h1>A real fund, run by young investors.</h1>
      <p class="lead">${esc(st.name)} is part of a program that gives young investors the chance to manage a real equity fund. The fund launches with ${capTxt()}, one per invited investor. Each investor buys 1 unit for ${money(baseAmt(), 0)}, then follows their balance as the market moves, and learn how a fund is run.</p>
      <div class="act">${applyBtn("btn pri lg")}<a class="btn lg" href="#eligibility">How invitations work</a></div>
      <p class="fine">Invitation only. ${capTxt()}, 1 per investor. Every request is approved by the manager. You can lose money.</p></div>
    <div class="fundcard" aria-label="Fund summary">
      <div class="fc-h">${MARK(34)}<div><b>${esc(st.name)}</b><small>${esc(st.ticker || "")} · ${esc(st.currency)}</small></div></div>
      <div class="k">Price per unit</div><div class="big num">${money(liveNav(), 4)}</div>
      ${si === null ? `<div class="chg mut">Launching soon</div>` : `<div class="chg ${sign(si)}">${si >= 0 ? "▲" : "▼"} ${(Math.abs(si) * 100).toFixed(2)}% <span>since launch</span></div>`}
      ${lineChart(g, (v) => money(v, 0), "The chart starts after the fund's first two daily values.")}
      <div class="fc-rows"><div><span>Net assets</span><b>${S.snap && N(S.snap.aum) > 0 ? big(S.snap.aum) : "–"}</b></div><div><span>Units left</span><b>${S.unitsLeft == null ? "–" : num(S.unitsLeft, 0) + " of " + num(S.settings.unit_cap, 0)}</b></div><div><span>Last valued</span><b>${last ? day(last.d) : "–"}</b></div></div>
    </div></div></section>
  <section class="band"><div class="wrap"><h2 class="ctr">How the program works.</h2><div class="wsfeat">
    <div><span class="fi">${I.chart}</span><h3>Your balance, live</h3><p>See what your units are worth today, what you have gained, and how that changed over any period.</p></div>
    <div><span class="fi">${I.plus}</span><h3>1 unit each, ${money(baseAmt(), 0)}</h3><p>The fund starts with ${capTxt()}. Every invited investor buys exactly one, so everyone starts on the same footing.</p></div>
    <div><span class="fi">${I.shield}</span><h3>Invitation only</h3><p>Places are offered by email invitation, and the manager approves every purchase and withdrawal.</p></div>
    <div><span class="fi">${I.chat}</span><h3>Talk to the manager</h3><p>Ask a question from your account and hear back from the person who runs the fund.</p></div>
  </div></div></section>
  <section class="band line"><div class="wrap wsstep"><h2>Getting started takes a few minutes.</h2><ol><li><b>Get invited</b><span>The manager sends you an invitation by email. There are no applications.</span></li><li><b>Buy your unit</b><span>Open the link, set a password and request your 1 unit for ${money(baseAmt(), 0)}. The manager approves it.</span></li><li><b>Watch it grow</b><span>Units are issued at that day's price and appear in your account.</span></li></ol></div></section>
  <section class="band line"><div class="wrap two"><div><h2>Questions, answered</h2><p class="intro">More in the <a class="tl" href="#faq">full FAQ</a>.</p></div><div class="faq">${[["Who can take part?", "The fund is invitation only, as part of a program for young investors. There are no applications. The manager sends each invitation by email."], ["How is my money valued?", "Your units are worth the fund's net asset value per unit: everything the fund owns, minus what it owes, divided by the units in issue."], ["How do I take money out?", "Request a withdrawal from your account. It is paid at the unit price on the day the manager processes it."], ["How much can I invest?", "The fund launches with ${capTxt()}. Each invited investor buys 1 unit for ${money(baseAmt(), 0)}, approved by the manager. There are no recurring or automatic investments."], ["Can I see what the fund holds?", "No. The portfolio is kept private, including from investors. You can follow the fund's value and price per unit."]].map(([q2, a2]) => `<details><summary>${q2}</summary><p>${a2}</p></details>`).join("")}</div></div></section>
  <section class="band line"><div class="wrap"><div class="wsrisk"><h3>Know the risk</h3><p>The fund invests in stocks, so its value can swing widely from day to day and fall a long way. Only invest money you will not need for several years. <a class="tl" href="#fund-risk">Read about the risks</a></p></div></div></section>
  ${foot()}`;
});

/* ---------- header on public pages ---------- */
function renderNav() {
  const r = route(), g = GROUP[r];
  let h = MENU.filter((m) => !m.hidden).map((m) => `<div class="dd"><a href="#${m.items[0]}" class="${g === m.k ? "on" : ""}" aria-haspopup="true">${m.t}</a><div class="menu">${m.items.map((k) => `<a href="#${k}">${TITLES[k]}</a>`).join("")}</div></div>`).join("");
  h += `<a href="#contact" class="${r === "contact" ? "on" : ""}">Contact</a>`;
  $("#links").innerHTML = h;
  $("#cta").innerHTML = S.session ? `${isMgr() ? `<a class="btn" href="#console">Console</a>` : ""}<a class="btn pri" href="#portal">My account</a>` : `<a class="btn pri" href="#signin">Log in</a>`;
  $("#util").innerHTML = "";
}

/* ---------- program rules: fixed base investment, no recurring, private holdings ---------- */
function baseAmt() { const st = S.settings; return N(st.unit_cap) > 0 ? (N(st.initial_nav) || 10) * (N(st.units_per_investor) || 1) : N(st.max_subscription) || N(st.min_initial) || 10; }
const capTxt = () => N(S.settings.unit_cap) > 0 ? `${num(S.settings.unit_cap, 0)} units at ${money(S.settings.initial_nav, 0)} each` : "a limited number of units";
const _loadPublic = loadPublic;
loadPublic = async function () { await _loadPublic(); try { S.unitsLeft = await q(sb.rpc("units_left")); } catch (e) { S.unitsLeft = null; } };
MENU[0].items = MENU[0].items.filter((k) => k !== "fund-portfolio");
portalPage("portal-invest", "Buy your unit", () => {
  const st = S.settings, amt = baseAmt(), m = myStats(), mine = S.orders.find((o) => o.kind === "subscribe" && (o.status === "pending" || o.status === "processed")), left = S.unitsLeft;
  const state = m.units > 0 || (mine && mine.status === "processed") ? "have" : mine ? "pending" : left !== null && left !== undefined && N(left) < (N(st.units_per_investor) || 1) ? "gone" : st.accepting === false ? "closed" : "open";
  const msg = { have: "You already own your unit. Each investor can buy one.", pending: "Your request is with the manager. Your unit is issued once your money arrives and the request is approved.", gone: `All ${num(st.unit_cap, 0)} units have been taken.`, closed: "The fund is not selling units right now.", open: "" }[state];
  return `<section class="card investbox"><div class="k mut">1 unit of ${esc(st.name)}</div><div class="big2 num">${money(amt, 2)}</div>
    <p class="mut">The fund launches with ${capTxt()}${left !== null && left !== undefined ? `, and ${num(left, 0)} ${N(left) === 1 ? "is" : "are"} still available` : ""}. Each invited investor can buy 1.</p>
    <form data-f="subscribe" novalidate style="margin-top:16px"><input type="hidden" name="amount" value="${amt}">
    <button class="btn pri lg" type="submit" ${state !== "open" ? "disabled" : ""}>Request my unit</button></form>
    ${msg ? `<p class="hint">${msg}</p>` : ""}</section>
  <section class="card"><h3>What happens next</h3><ol class="steps" style="padding-left:18px;margin-top:10px"><li>Your request goes to the manager.</li><li>Send ${money(amt, 0)} quoting the reference on your request.</li><li>Once the money arrives, the manager approves it and your unit is issued at ${money(st.initial_nav, 0)}.</li></ol></section>
  ${pendingList("subscribe")}`;
}, { sub: () => "One unit per investor, approved by the manager." });
portalPage("portal-recurring", "Recurring investments", () => `<section class="card"><h3>Not offered in this fund</h3><p class="mut" style="margin:6px 0 16px">Each investor buys 1 unit for ${money(baseAmt(), 0)}, approved by the manager, so there are no automatic or scheduled investments.</p><a class="btn pri" href="#portal-invest">Invest ${money(baseAmt(), 0)}</a></section>`, { sub: () => "" });
portalPage("portal-holdings", "Holdings", () => `<section class="card"><h3>The portfolio is private</h3><p class="mut" style="margin:6px 0 16px">The fund does not share its holdings, including with investors. You can follow the fund's value and price per unit, and your own balance.</p><a class="btn pri" href="#portal-performance">See performance</a></section>`, { sub: () => "" });

/* ---------- invitation only ---------- */
page("apply", "Invitation only", "invest", () => `<div class="wsauth"><header><a href="#home" aria-label="${esc(S.settings.name)} home">${WORD()}</a><a class="tl" href="#home">Back to site</a></header><main><div class="authx-box"><h1>Invitation only</h1><p class="authx-sub">${esc(S.settings.name)} does not take applications. The manager invites each investor by email, and the link in that email opens your account.</p>${S.session ? `<a class="btn pri block" href="#portal">Go to my account</a>` : `<a class="btn pri block" href="#signin">Log in</a>`}</div></main><footer class="wsauth-f"><span></span></footer></div>`);
doc("eligibility", "How invitations work", "invest", "The fund is invitation only. There are no applications.", () => `<h2>Who can take part</h2><p>${esc(S.settings.name)} is part of a program that gives young investors the chance to manage a real fund. Places are offered by invitation only, and invitations are sent by the manager by email.</p>
<h2>Accepting an invitation</h2><ol><li>Open the invitation email and click the link.</li><li>Choose a password. Your account opens straight away.</li><li>Request your 1 unit for ${money(baseAmt(), 0)}. The fund launches with ${capTxt()}, so places are limited.</li><li>Send the money quoting your reference. The manager approves the request when it arrives, and your units are issued.</li></ol>
<h2>What you can and cannot do</h2><ul><li>Each investor buys exactly 1 unit for ${money(baseAmt(), 0)}, approved by the manager.</li><li>There are no recurring or automatic investments.</li><li>Withdrawals are requested from your account and approved by the manager.</li><li>The fund's holdings are private. You see the fund's value, its price per unit and your own balance.</li></ul>`);
conPage("console-invites", "Invitations", () => {
  const list = S.con.invites || [], prof = (e) => S.con.profiles.find((p) => p.email.toLowerCase() === e), base = baseAmt();
  return `<div class="cols2"><form class="card" data-f="invite" novalidate><h3>Invite someone</h3><p class="mut" style="margin:4px 0 14px">They get an email with a link to open their account. New people choose a password; people who already have a login get a sign-in link. Each invitation lets that person buy 1 unit for ${money(base, 0)}${S.unitsLeft != null ? ` (${num(S.unitsLeft, 0)} of ${num(S.settings.unit_cap, 0)} units left)` : ""}.</p>
    <div class="field"><label for="iv-n">Name</label><input id="iv-n" name="name" autocomplete="off"></div>
    <div class="field"><label for="iv-e">Email</label><input id="iv-e" name="email" type="email" required autocomplete="off"></div>
    <button class="btn pri" type="submit">Send invitation</button></form>
  <div class="card"><h3>How it works</h3><ul class="ticks" style="margin:10px 0 0"><li>There are no public applications. Only invited emails become investors.</li><li>Opening the link signs them in and opens their account.</li><li>Their 1-unit request for ${money(base, 0)} then appears in Orders for you to approve.</li><li>Revoking removes access for anyone who has not invested yet.</li></ul></div></div>
  <section class="card list"><div class="lh"><h3>Invited (${list.filter((i) => i.status === "invited").length})</h3></div>${list.length ? list.map((i) => { const p = prof(i.email), u = p ? unitsOf(p.id) : 0; return `<div class="row"><span class="ib">${I.user}</span><div class="rm"><b>${esc(i.full_name || i.email)}</b><small>${esc(i.email)} · invited ${day(i.invited_at)}${i.sent_count > 1 ? ", sent " + i.sent_count + " times" : ""}</small></div><div class="rv"><small>${i.status === "revoked" ? "Revoked" : p ? (u > 0 ? num(u, 4) + " units" : "Account opened") : "Not opened yet"}</small></div>${i.status === "invited" ? `<button class="btn sm" data-a="reinvite" data-e="${esc(i.email)}" data-n="${esc(i.full_name)}">Resend</button>${u > 0 ? "" : `<button class="btn sm ghost danger" data-a="revokeinv" data-e="${esc(i.email)}">Revoke</button>`}` : `<button class="btn sm" data-a="reinvite" data-e="${esc(i.email)}" data-n="${esc(i.full_name)}">Re-invite</button>`}</div>`; }).join("") : `<div class="empty">No one invited yet.</div>`}</section>`;
});
CON_SUB["console-invites"] = "Invite investors by email.";
async function sendInvite(email, name) {
  const { data, error } = await sbRaw.functions.invoke("w2-invite", { body: { email, name, redirect: location.origin + location.pathname } });
  if (error) { let m = error.message; try { m = (await error.context.json()).error || m; } catch (_) {} throw new Error(m); }
  if (data.error && !data.emailed) toast(`Invited, but the email could not be sent: ${data.error}`, true);
  else toast(data.existing ? `${email} already had a login. They are now an investor and were emailed a sign-in link.` : `Invitation emailed to ${email}.`);
  await refresh();
}
FORMS.invite = async (d, f) => { await sendInvite(d.email.trim(), (d.name || "").trim()); f.reset(); };
ACT.reinvite = (b) => sendInvite(b.dataset.e, b.dataset.n || "");
ACT.revokeinv = async (b) => { if (await ask("Revoke this invitation?", `${b.dataset.e} will lose access to the fund. This only works for someone who has not invested yet.`, "Revoke")) { await q(sb.rpc("revoke_invite", { p_email: b.dataset.e })); toast("Invitation revoked."); await refresh(); } };
const _loadConsole = loadConsole;
loadConsole = async function () { await _loadConsole(); try { S.con.invites = (await q(sb.from("invites").select("*").order("invited_at", { ascending: false }))) || []; } catch (e) { S.con.invites = []; } };
