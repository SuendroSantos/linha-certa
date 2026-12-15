import { MARKETS, parseLine, marketValue, summarize, headToHead } from "./stats.js";
import { searchPlayers } from "./search.js";
import { barChartSVG } from "./chart.js";
import { loadData } from "./data.js";
import { formatBrt } from "./time.js";
import { createFavorites } from "./favorites.js";

const favs = createFavorites();

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = { data: null, player: null, market: "pts", opp: null };

// ---------- Checar linha ----------
function fmtRate(r) {
  if (!r.total) return { v: "—", s: "Sem jogos", cls: "" };
  const pct = r.pct == null ? null : Math.round(r.pct * 100);
  const cls = pct == null ? "" : pct >= 60 ? "good" : pct <= 40 ? "bad" : "mid";
  return { v: pct == null ? "—" : `${pct}%`, s: `${r.over}/${r.over + r.under}${r.push ? ` · ${r.push} empate` : ""}`, cls };
}

function card(label, r) {
  const f = fmtRate(r);
  return `<div class="card"><div class="k">${label}</div><div class="v ${f.cls}">${f.v}</div><div class="s">${f.s}</div></div>`;
}

function opponentToday(team) {
  const g = (state.data.today || []).find((x) => x.home === team || x.away === team);
  if (!g) return null;
  return g.home === team ? { opp: g.away, home: true } : { opp: g.home, home: false };
}

function renderResult() {
  const out = $("result");
  if (!state.data) return;
  if (!state.player) { out.innerHTML = `<p class="msg">Busque um jogador para começar.</p>`; return; }
  const raw = $("line").value;
  const line = parseLine(raw);
  if (line == null) {
    out.innerHTML = `<p class="msg">${raw.trim() ? "Digite uma linha válida (ex.: 25,5)." : "Digite a linha da casa de apostas."}</p>`;
    return;
  }
  const games = state.data.logs[String(state.player.id)] || [];
  const s = summarize(games, state.market, line);
  if (!s.windows.season.total) { out.innerHTML = `<p class="msg">Sem jogos nesta temporada.</p>`; return; }

  const played = games.filter((g) => g[3] > 0);
  const last20 = played.slice(0, 20).reverse().map((g) => marketValue(g, state.market));
  const today = opponentToday(state.player.team);
  const opp = state.opp || today?.opp || null;
  const h2h = opp ? headToHead(games, state.data.h2h?.[String(state.player.id)], state.market, line, opp, 10) : null;
  const num = (x) => (x == null ? "—" : x.toFixed(1).replace(".", ","));

  out.innerHTML = `
    <h3>Over ${String(line).replace(".", ",")} ${esc(MARKETS[state.market].label)}</h3>
    <div class="cards">
      ${card("Últ. 5", s.windows.l5)}${card("Últ. 10", s.windows.l10)}${card("Últ. 20", s.windows.l20)}${card("Temporada", s.windows.season)}
    </div>
    <div class="row">
      <div class="card"><div class="k">Média</div><div class="v">${num(s.avg)}</div></div>
      <div class="card"><div class="k">Mediana</div><div class="v">${num(s.median)}</div></div>
    </div>
    <div class="row">${card("Em casa", s.home)}${card("Fora", s.away)}</div>
    ${h2hBlock(opp, today, h2h, line)}
    <div class="chartbox"><h3>Últimos ${last20.length} jogos (linha tracejada = ${String(line).replace(".", ",")})</h3>${barChartSVG(last20, line)}</div>
    <button class="fav" id="favbtn"></button>`;
  const sel = $("oppsel");
  if (sel) sel.onchange = () => { state.opp = sel.value || null; renderResult(); };
  const fav = { playerId: state.player.id, market: state.market, line };
  const btn = $("favbtn");
  const paint = () => (btn.textContent = favs.has(favs.keyOf(fav)) ? "★ Nos favoritos (tocar para remover)" : "☆ Salvar nos favoritos");
  btn.onclick = () => { favs.has(favs.keyOf(fav)) ? favs.remove(favs.keyOf(fav)) : favs.add(fav); paint(); };
  paint();
}

// ---------- Hoje ----------
function rosterOf(team) {
  const avgMin = (p) => {
    const g = (state.data.logs[String(p.id)] || []).filter((x) => x[3] > 0).slice(0, 10);
    return g.length ? g.reduce((a, x) => a + x[3], 0) / g.length : 0;
  };
  return state.data.players.filter((p) => p.team === team).map((p) => ({ p, m: avgMin(p) })).filter((x) => x.m > 0)
    .sort((a, b) => b.m - a.m).map((x) => x.p);
}

function renderToday() {
  const box = $("tab-hoje");
  const games = state.data.today || [];
  if (!games.length) { box.innerHTML = `<p class="msg">Nenhum jogo nas próximas horas.</p>`; return; }
  box.innerHTML = `<h3 class="sub">Próximos jogos (horário de Brasília)</h3><ul class="list">${games
    .map((g, i) => `<li><div class="game"><span class="teams"><button data-t="${esc(g.away)}" data-i="${i}">${esc(g.away)}</button> @ <button data-t="${esc(g.home)}" data-i="${i}">${esc(g.home)}</button></span><span class="time">${formatBrt(g.tipoff)}</span></div><div class="roster" id="roster-${i}"></div></li>`)
    .join("")}</ul>`;
  box.querySelectorAll(".teams button").forEach((b) => (b.onclick = () => {
    const players = rosterOf(b.dataset.t);
    const r = $(`roster-${b.dataset.i}`);
    r.innerHTML = players.length ? players.map((p, j) => `<button class="chip" data-j="${j}">${esc(p.name)}</button>`).join("") : `<span class="msg">Sem jogadores.</span>`;
    r.querySelectorAll("button").forEach((c) => (c.onclick = () => openCheck(players[+c.dataset.j])));
  }));
}

// ---------- Favoritos ----------
function renderFavorites() {
  const box = $("tab-favoritos");
  const list = favs.list();
  if (!list.length) { box.innerHTML = `<p class="msg">Nenhum favorito ainda. Checa uma linha e toque em "Salvar nos favoritos".</p>`; return; }
  const byId = new Map(state.data.players.map((p) => [p.id, p]));
  box.innerHTML = `<ul class="list">${list.map((f, i) => {
    const p = byId.get(f.playerId);
    if (!p || !MARKETS[f.market]) return "";
    const r = summarize(state.data.logs[String(p.id)] || [], f.market, f.line).windows.l10;
    const fr = fmtRate(r);
    return `<li class="favitem"><div class="info" data-i="${i}"><strong>${esc(p.name)}</strong><small>Over ${String(f.line).replace(".", ",")} ${esc(MARKETS[f.market].label)} · Últ. 10: <span class="${fr.cls}">${fr.v}</span> (${fr.s})</small></div><button class="del" data-k="${esc(favs.keyOf(f))}" aria-label="Remover">×</button></li>`;
  }).join("")}</ul>`;
  box.querySelectorAll(".info").forEach((el) => (el.onclick = () => {
    const f = list[+el.dataset.i];
    openCheck(byId.get(f.playerId), f.market, f.line);
  }));
  box.querySelectorAll(".del").forEach((b) => (b.onclick = () => { favs.remove(b.dataset.k); renderFavorites(); }));
}

function teamsList() {
  return [...new Set(state.data.players.map((p) => p.team))].filter((t) => t && t !== state.player?.team).sort();
}

function h2hBlock(opp, today, h, line) {
  const options = [`<option value="">${today ? `Hoje: ${today.home ? "vs" : "@"} ${esc(today.opp)}` : "Escolha um time"}</option>`]
    .concat(teamsList().map((t) => `<option value="${esc(t)}" ${t === state.opp ? "selected" : ""}>${esc(t)}</option>`)).join("");
  const head = `<div class="h2hhead"><h3>Confronto direto (últ. 3 temporadas)</h3><select id="oppsel" aria-label="Adversário">${options}</select></div>`;
  if (!opp) return `<div class="chartbox">${head}<p class="msg">Sem jogo hoje. Escolha um adversário.</p></div>`;
  if (!h.total) return `<div class="chartbox">${head}<p class="msg">Nenhum jogo contra ${esc(opp)} nas últimas 3 temporadas.</p></div>`;
  const f = fmtRate(h);
  const fmtDate = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(2, 4)}`;
  const rows = h.games.map((g) => `<li><span>${fmtDate(g.date)} · ${g.home ? "vs" : "@"} ${esc(opp)}</span><strong class="${g.cls === "over" ? "good" : g.cls === "under" ? "bad" : ""}">${g.value} ${g.cls === "over" ? "✓" : g.cls === "under" ? "✗" : "="}</strong></li>`).join("");
  return `<div class="chartbox">${head}<p class="h2hsum">Contra ${esc(opp)}: <span class="${f.cls}">${f.v}</span> · ${f.s} nos últimos ${h.total} jogos (linha ${String(line).replace(".", ",")})</p><ul class="h2hlist">${rows}</ul></div>`;
}

function pickPlayer(p) {
  state.player = p;
  state.opp = null;
  $("q").value = "";
  $("suggestions").innerHTML = "";
  const box = $("picked");
  box.hidden = false;
  box.innerHTML = `<span><strong>${esc(p.name)}</strong> <small>${esc(p.team)}</small></span><button id="change">Trocar</button>`;
  $("change").onclick = () => { state.player = null; box.hidden = true; $("q").focus(); renderResult(); };
  renderResult();
}

function renderSuggestions() {
  const list = searchPlayers(state.data.players, $("q").value);
  $("suggestions").innerHTML = list.map((p, i) => `<li data-i="${i}">${esc(p.name)}<small>${esc(p.team)}</small></li>`).join("");
  $("suggestions").querySelectorAll("li").forEach((li) => (li.onclick = () => pickPlayer(list[+li.dataset.i])));
}

function renderMarkets() {
  $("markets").innerHTML = Object.entries(MARKETS)
    .map(([k, m]) => `<button data-m="${k}" class="${k === state.market ? "active" : ""}" role="radio" aria-checked="${k === state.market}">${esc(m.label)}</button>`)
    .join("");
  $("markets").querySelectorAll("button").forEach((b) => (b.onclick = () => { state.market = b.dataset.m; renderMarkets(); renderResult(); }));
}

// ---------- Abas ----------
export function showTab(name) {
  document.querySelectorAll(".tab").forEach((t) => (t.hidden = t.id !== `tab-${name}`));
  document.querySelectorAll(".tabbar button").forEach((b) => b.classList.toggle("active", b.dataset.tab === name));
  if (!state.data) return;
  if (name === "hoje") renderToday();
  if (name === "favoritos") renderFavorites();
}

export function openCheck(player, market, line) {
  if (market) state.market = market;
  renderMarkets();
  if (line != null) $("line").value = String(line).replace(".", ",");
  showTab("checar");
  pickPlayer(player);
}

export { state };

async function init() {
  document.querySelectorAll(".tabbar button").forEach((b) => (b.onclick = () => showTab(b.dataset.tab)));
  renderMarkets();
  const data = await loadData();
  if (data.error) {
    const msg = `<p class="msg">Dados ainda não disponíveis. Tente mais tarde.</p>`;
    ["result", "tab-hoje", "tab-favoritos"].forEach((id) => ($(id).innerHTML = msg));
    console.warn(data.error);
    return;
  }
  state.data = data;
  $("updated").textContent = `Dados atualizados em: ${formatBrt(data.meta.updated_at)}`;
  $("q").oninput = renderSuggestions;
  $("line").oninput = renderResult;
  renderResult();
}

init();
