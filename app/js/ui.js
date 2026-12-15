import { MARKETS, parseLine, marketValue, summarize, vsOpponent } from "./stats.js";
import { searchPlayers } from "./search.js";
import { barChartSVG } from "./chart.js";
import { loadData } from "./data.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const state = { data: null, player: null, market: "pts" };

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
  const vs = today ? vsOpponent(games, state.market, line, today.opp) : null;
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
    ${today ? `<div class="row">${card(`Hoje ${today.home ? "vs" : "@"} ${esc(today.opp)} · histórico`, vs)}</div>` : ""}
    <div class="chartbox"><h3>Últimos ${last20.length} jogos (linha tracejada = ${String(line).replace(".", ",")})</h3>${barChartSVG(last20, line)}</div>
    <button class="fav" id="favbtn"></button>`;
  window.dispatchEvent(new CustomEvent("result-rendered", { detail: { line } }));
}

function pickPlayer(p) {
  state.player = p;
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
  window.dispatchEvent(new CustomEvent("tab-shown", { detail: name }));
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
    $("result").innerHTML = `<p class="msg">Dados ainda não disponíveis. Tente mais tarde.</p>`;
    console.warn(data.error);
    return;
  }
  state.data = data;
  $("q").oninput = renderSuggestions;
  $("line").oninput = renderResult;
  renderResult();
  window.dispatchEvent(new CustomEvent("data-ready"));
}

init();
